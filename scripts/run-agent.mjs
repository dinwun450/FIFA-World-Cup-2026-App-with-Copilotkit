#!/usr/bin/env node
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const agentDir = join(root, "agent");

const command = "uv";
const args = ["run", "langgraph", "dev", "--port", "8123", "--no-browser"];

const child = spawn(command, args, {
  cwd: agentDir,
  env: {
    ...process.env,
    PYTHONUTF8: "1",
    PYTHONIOENCODING: "utf-8",
  },
  stdio: "inherit",
  shell: false,
});

child.on("error", (error) => {
  console.error(`Failed to start LangGraph agent: ${error.message}`);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
