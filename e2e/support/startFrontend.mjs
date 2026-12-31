/** Builds the frontend and serves it like nginx in production, with the URL of the tested API. */
import { execSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../../frontend", import.meta.url));
const outDir = fileURLToPath(new URL("../.build/frontend", import.meta.url));
const { API_URL, FRONTEND_PORT } = process.env;

const CONTENT_TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

execSync(`yarn -s build-only --outDir "${outDir}" --emptyOutDir`, { cwd, stdio: "inherit" });
// the same mechanism is used by frontend/.docker/docker-entrypoint.sh
await writeFile(join(outDir, "env.js"), `window.__environment = ${JSON.stringify({ API_URL })};`);

createServer(async (request, response) => {
  const path = normalize(new URL(request.url, "http://localhost").pathname);
  const file = extname(path) in CONTENT_TYPES ? path : "index.html";
  try {
    const content = await readFile(join(outDir, file));
    response.setHeader("content-type", CONTENT_TYPES[extname(file)]).end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(FRONTEND_PORT);
