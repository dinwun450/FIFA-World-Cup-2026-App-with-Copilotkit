#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nodeBin = process.execPath;

function runInfra() {
  const result = spawnSync(nodeBin, [join("scripts", "copilotkit-dev-infra.mjs")], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
    shell: false,
  });

  if (result.error) {
    console.error(`Failed to run dev infra: ${result.error.message}`);
    process.exit(1);
  }

  if ((result.status ?? 1) !== 0) {
    process.exit(result.status ?? 1);
  }
}

function prefixOutput(child, name) {
  child.stdout?.on("data", (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) {
      console.log(`[${name}] ${line}`);
    }
  });
  child.stderr?.on("data", (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) {
      console.error(`[${name}] ${line}`);
    }
  });
}

function startProcess(name, command, args, cwd = root) {
  const child = spawn(command, args, {
    cwd,
    env: process.env,
    stdio: ["inherit", "pipe", "pipe"],
    shell: false,
  });

  prefixOutput(child, name);

  child.on("error", (error) => {
    console.error(`[${name}] failed to start: ${error.message}`);
    stopAll(1);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    console.error(
      `[${name}] exited ${signal ? `with signal ${signal}` : `with code ${code ?? 0}`}`,
    );
    stopAll(code ?? 1);
  });

  children.push(child);
  return child;
}

function isAgentRunning() {
  return new Promise((resolve) => {
    const request = http.get("http://localhost:8123/ok", (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });

    request.on("error", () => resolve(false));
    request.setTimeout(1500, () => {
      request.destroy();
      resolve(false);
    });
  });
}

function stopAll(code = 0) {
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(code);
}

let shuttingDown = false;
const children = [];

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

runInfra();

startProcess("ui", nodeBin, [join("node_modules", "next", "dist", "bin", "next"), "dev", "--turbopack"]);

if (await isAgentRunning()) {
  console.log("[agent] Reusing existing LangGraph server at http://localhost:8123");
} else {
  startProcess("agent", nodeBin, [join("scripts", "run-agent.mjs")]);
}
