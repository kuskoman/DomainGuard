/**
 * Loaded into the API and the worker with "node --require". Redirects connections made to the internet
 * (whois, RDAP, crt.sh, DNS and monitored hosts) to fakeInternet.mjs. Code of the application is not changed in any way.
 */
const dns = require("node:dns");
const net = require("node:net");
const tls = require("node:tls");

const WHOIS_PORT = 43;
const HTTPS_PORT = 443;
/** Nothing listens on this port */
const CLOSED_PORT = 1;

const { connect: netConnect } = net;
net.connect = (options, ...rest) => {
  if (Number(options?.port) !== WHOIS_PORT) return netConnect(options, ...rest);
  // the server was replaced with whois.nixiregistry.in, but the whois library still uses the old one
  if (options.host === "whois.registry.in") return netConnect({ ...options, host: "whois.invalid" }, ...rest);

  const { FAKE_WHOIS_PORT, FAKE_IANA_WHOIS_PORT } = process.env;
  const port = options.host === "whois.iana.org" ? FAKE_IANA_WHOIS_PORT : FAKE_WHOIS_PORT;
  return netConnect({ ...options, host: "127.0.0.1", port: Number(port) }, ...rest);
};

const { connect: tlsConnect } = tls;
tls.connect = (options, ...rest) => {
  if (Number(options?.port) !== HTTPS_PORT) return tlsConnect(options, ...rest);

  const host = options.servername || options.host;
  // resolves to the loopback address, as if the owner of the domain pointed it at the internal network
  if (host.startsWith("internal.")) return tlsConnect({ ...options, host: "localhost" }, ...rest);

  const port = host.startsWith("offline.") ? CLOSED_PORT : Number(process.env.FAKE_HTTPS_PORT);
  // certificates of the fake server are self-signed
  return tlsConnect({ ...options, host: "127.0.0.1", port, servername: host, rejectUnauthorized: false }, ...rest);
};

/** Records are added by tests, see setTxtRecord in fixtures.ts */
dns.promises.resolveTxt = async (name) => {
  const response = await fetch(`http://127.0.0.1:${process.env.FAKE_CONTROL_PORT}/txt/${name}`);
  if (!response.ok) throw Object.assign(new Error(`queryTxt ENOTFOUND ${name}`), { code: "ENOTFOUND" });
  return [[await response.text()]];
};
