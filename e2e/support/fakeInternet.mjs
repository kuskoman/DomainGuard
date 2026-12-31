/**
 * Fake whois server, crt.sh and monitored hosts. Behaviour depends on the name of a domain:
 * - expires-<days>d-*    the domain expires in the given number of days (200 by default)
 * - no-expiration-*      whois does not return the expiration date
 * - crtsh-down-*         crt.sh responds with 502
 * - expiring-cert-*      has an additional host "soon.*" with a certificate that expires in 3 days
 * Every domain has also "www.*" with a valid certificate, and "offline.*" that refuses connections.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSecureContext } from "node:tls";

const DAY = 24 * 60 * 60 * 1000;
const { FAKE_WHOIS_PORT, FAKE_HTTPS_PORT } = process.env;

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

const getWhoisResponse = (domain) => {
  const lines = [`Domain Name: ${domain}`, "Registrar: E2E Registrar"];
  if (!domain.startsWith("no-expiration-")) {
    const days = Number(domain.match(/^expires-(\d+)d-/)?.[1] ?? 200);
    // half of a day is added, so rounding does not depend on the duration of a test
    const expirationDate = new Date(Date.now() + (days + 0.5) * DAY).toISOString();
    lines.push(`Registrar Registration Expiration Date: ${expirationDate}`);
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

    const domain = searchParams.get("q");
    if (!domain || domain.startsWith("crtsh-down-")) {
      response.statusCode = 502;
      return response.end("Bad Gateway");
    }

    response.setHeader("content-type", "application/json");
    // crt.sh returns names of a single certificate separated with new lines, and the same name many times
    const hostnames = getHostnames(domain);
    response.end(
      JSON.stringify([
        { common_name: domain, name_value: hostnames.join("\n") },
        { common_name: domain, name_value: domain },
      ])
    );
  }
).listen(FAKE_HTTPS_PORT);
