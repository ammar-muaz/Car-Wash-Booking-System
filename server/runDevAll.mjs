import { spawn } from "node:child_process";

const run = (cmd, args, name) => {
  const child = spawn(cmd, args, {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[dev:all] ${name} exited with code ${code}`);
    }
  });
  return child;
};

const upload = run("npm", ["run", "dev:upload"], "upload");
const app = run("npm", ["run", "dev"], "app");

const shutdown = () => {
  upload.kill("SIGINT");
  app.kill("SIGINT");
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
