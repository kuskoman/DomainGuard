/**
 * Fake whois server, RDAP, crt.sh, monitored hosts, DNS and SMTP. Behaviour depends on the name of a domain:
 * - expires-<days>d-*    the domain expires in the given number of days (200 by default)
 * - no-expiration-*      whois does not return the expiration date
 * - crtsh-down-*         crt.sh responds with 502
 * - expiring-cert-*      has an additional host "soon.*" with a certificate that expires in 3 days
 * - *.net                supports RDAP, and expires in 120 days
 * - polish-*             whois responds in the format of .pl domains, and the domain expires in 60 days
 * Every domain has also "www.*" with a valid certificate, and "offline.*" that refuses connections.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSecureContext } from "node:tls";

const DAY = 24 * 60 * 60 * 1000;
const { FAKE_WHOIS_PORT, FAKE_IANA_WHOIS_PORT, FAKE_HTTPS_PORT, FAKE_SMTP_PORT, FAKE_CONTROL_PORT } = process.env;

const createCertificate = (days) => {
  const directory = mkdtempSync(join(tmpdir(), "domainguard-e2e-"));
  const [keyPath, certPath] = [join(directory, "key.pem"), join(directory, "cert.pem")];
  execFileSync(
    "openssl",
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=e2e", "-days", String(days)].concat(
      ["-keyout", keyPath],
      ["-out", certPath]
    ),
    { stdio: "ignore" }
  );
  const certificate = { key: readFileSync(keyPath), cert: readFileSync(certPath) };
  rmSync(directory, { recursive: true });
  return certificate;
};

const validCertificate = createCertificate(90);
const expiringContext = createSecureContext(createCertificate(3));
const validContext = createSecureContext(validCertificate);

// half of a day is added, so rounding does not depend on the duration of a test
const daysFromNow = (days) => new Date(Date.now() + (days + 0.5) * DAY).toISOString();

const getWhoisResponse = (domain) => {
  if (domain.startsWith("polish-")) {
    const renewalDate = daysFromNow(60).replace("T", " ").replaceAll("-", ".").slice(0, 19);
    return `DOMAIN NAME:           ${domain}\r\nrenewal date:          ${renewalDate}\r\n`;
  }

  const lines = [`Domain Name: ${domain}`, "Registrar: E2E Registrar"];
  if (!domain.startsWith("no-expiration-")) {
    const days = Number(domain.match(/^expires-(\d+)d-/)?.[1] ?? 200);
    lines.push(`Registrar Registration Expiration Date: ${daysFromNow(days)}`);
  }
  return `${lines.join("\r\n")}\r\n`;
};

createServer((socket) => {
  socket.on("error", () => undefined);
  socket.once("data", (query) => {
    // some servers need additional parameters before the name
    const domain = query.toString().trim().split(/\s+/).at(-1);
    socket.end(getWhoisResponse(domain));
  });
}).listen(FAKE_WHOIS_PORT);

/** Responds with the address of the current whois server */
createServer((socket) => {
  socket.on("error", () => undefined);
  socket.once("data", () => socket.end("refer:        whois.nixiregistry.in\r\n"));
}).listen(FAKE_IANA_WHOIS_PORT);

const getHostnames = (domain) => [
  domain,
  `www.${domain}`,
  `offline.${domain}`,
  ...(domain.startsWith("expiring-cert-") ? [`soon.${domain}`] : []),
];

createHttpsServer(
  {
    ...validCertificate,
    SNICallback: (hostname, callback) => callback(null, hostname.startsWith("soon.") ? expiringContext : validContext),
  },
  (request, response) => {
    const { searchParams, pathname } = new URL(request.url, "https://crt.sh");
    if (pathname === "/health") return response.end("ok");

    const respondWithJson = (body) => {
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(body));
    };
    if (pathname === "/rdap/dns.json") {
      return respondWithJson({ services: [[["net"], ["https://rdap.example/"]]] });
    }
    if (pathname.startsWith("/domain/")) {
      return respondWithJson({ events: [{ eventAction: "expiration", eventDate: daysFromNow(120) }] });
    }

    const domain = searchParams.get("q");
    if (!domain || domain.startsWith("crtsh-down-")) {
      response.statusCode = 502;
      return response.end("Bad Gateway");
    }

    // crt.sh returns names of a single certificate separated with new lines, and the same name many times
    const hostnames = getHostnames(domain);
    respondWithJson([
      { common_name: domain, name_value: hostnames.join("\n") },
      { common_name: domain, name_value: domain },
    ]);
  }
).listen(FAKE_HTTPS_PORT);

const emails = [];

const parseEmail = (content) => {
  const [headers, ...body] = content.split("\r\n\r\n");
  const text = body.join("\r\n\r\n");
  return {
    to: headers.match(/^To: (.*)$/im)?.[1],
    subject: headers.match(/^Subject: (.*(?:\r\n\s.*)*)/im)?.[1].replace(/\r\n\s/g, " "),
    text: /quoted-printable/i.test(headers)
      ? text.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, code) => String.fromCharCode(parseInt(code, 16)))
      : text,
  };
};

/** Accepts every email */
createServer((socket) => {
  let buffer = "";
  let isReadingEmail = false;
  const reply = (line) => socket.write(`${line}\r\n`);

  socket.on("error", () => undefined);
  reply("220 e2e");
  socket.on("data", (chunk) => {
    buffer += chunk;
    for (;;) {
      const separator = isReadingEmail ? "\r\n.\r\n" : "\r\n";
      const end = buffer.indexOf(separator);
      if (end === -1) return;
      const content = buffer.slice(0, end);
      buffer = buffer.slice(end + separator.length);

      if (isReadingEmail) {
        emails.push(parseEmail(content));
        isReadingEmail = false;
        reply("250 OK");
      } else if (/^DATA/i.test(content)) {
        isReadingEmail = true;
        reply("354 Go ahead");
      } else if (/^QUIT/i.test(content)) {
        socket.end("221 Bye\r\n");
      } else {
        reply("250 OK");
      }
    }
  });
}).listen(FAKE_SMTP_PORT, "127.0.0.1");

const txtRecords = new Map();

/** Lets tests read received emails and change DNS records */
createHttpServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url, "http://localhost");
  if (pathname === "/emails") {
    return response.end(JSON.stringify(emails.filter(({ to }) => to === searchParams.get("to"))));
  }

  const name = pathname.replace("/txt/", "");
  if (request.method === "PUT") {
    txtRecords.set(name, searchParams.get("value"));
    return response.end();
  }
  response.statusCode = txtRecords.has(name) ? 200 : 404;
  response.end(txtRecords.get(name));
}).listen(FAKE_CONTROL_PORT, "127.0.0.1");
