/** Migrates the database, builds the backend, and runs the API and the worker as in production. */
import { execSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../../backend", import.meta.url));
const redirectInternet = fileURLToPath(new URL("./redirectInternet.cjs", import.meta.url));

execSync("yarn -s prisma generate && yarn -s prisma migrate deploy && yarn -s build", { cwd, stdio: "inherit" });

const processes = ["dist/main.js", "dist/worker.js"].map((file) =>
  spawn(process.execPath, ["--require", redirectInternet, file], { cwd, stdio: "inherit" })
);

let isStopping = false;
const stop = (code) => {
  if (isStopping) return;
  isStopping = true;
  processes.forEach((child) => child.kill());
  process.exitCode = code;
};
// tests should not continue when any of the processes is missing
processes.forEach((child) => child.on("exit", () => stop(1)));
["SIGINT", "SIGTERM"].forEach((signal) => process.on(signal, () => stop(0)));
