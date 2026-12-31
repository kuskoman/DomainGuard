/**
 * Loaded into the API and the worker with "node --require". Redirects connections made to the internet
 * (whois, crt.sh and monitored hosts) to fakeInternet.mjs. Code of the application is not changed in any way.
 */
const net = require("node:net");
const tls = require("node:tls");

const WHOIS_PORT = 43;
const HTTPS_PORT = 443;
/** Nothing listens on this port */
const CLOSED_PORT = 1;

const { connect: netConnect } = net;
net.connect = (options, ...rest) =>
  Number(options?.port) === WHOIS_PORT
    ? netConnect({ ...options, host: "127.0.0.1", port: Number(process.env.FAKE_WHOIS_PORT) }, ...rest)
    : netConnect(options, ...rest);

const { connect: tlsConnect } = tls;
tls.connect = (options, ...rest) => {
  if (Number(options?.port) !== HTTPS_PORT) return tlsConnect(options, ...rest);

  const host = options.servername || options.host;
  const port = host.startsWith("offline.") ? CLOSED_PORT : Number(process.env.FAKE_HTTPS_PORT);
  // certificates of the fake server are self-signed
  return tlsConnect({ ...options, host: "127.0.0.1", port, servername: host, rejectUnauthorized: false }, ...rest);
};
