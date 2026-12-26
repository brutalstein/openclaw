import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getShellConfig } from "../src/agents/shell-utils.js";
import { onDecodedOutput } from "../src/process/decoded-output.js";
import { runCommandWithTimeout } from "../src/process/exec.js";
import { getProcessSupervisor } from "../src/process/supervisor/index.js";
const [label, name] = process.argv.slice(2) as [string, string];
const cwd = mkdtempSync(join(tmpdir(), "oem-"));
writeFileSync(join(cwd, name), "");
const args = ["/d", "/c", "dir", "/b"];
const page = spawnSync("cmd.exe", ["/d", "/c", "chcp"], { windowsHide: true })
  .stdout.toString()
  .trim();
const raw = spawnSync("cmd.exe", args, { cwd, windowsHide: true }).stdout.toString("hex");
const captured = (
  await runCommandWithTimeout(["cmd.exe", ...args], { cwd, timeoutMs: 30_000 })
).stdout.trim();
const child = spawn("cmd.exe", args, {
  cwd,
  windowsHide: true,
  stdio: ["ignore", "pipe", "ignore"],
});
let streamed = "";
onDecodedOutput(child.stdout, (chunk) => (streamed += chunk));
await once(child, "close");
const utf8 = (
  await runCommandWithTimeout([process.execPath, "-e", `console.log(${JSON.stringify(name)})`], {
    timeoutMs: 30_000,
  })
).stdout.trim();
// Same supervisor and shell the agent exec tool launches commands with.
const { shell, args: shellArgs } = await getShellConfig();
const agentRun = async (command: string, argv = [shell, ...shellArgs, command]) => {
  let text = "";
  const run = await getProcessSupervisor().spawn({
    mode: "child",
    argv,
    cwd,
    stdinMode: "pipe-closed",
    executionIntent: "agent-tool",
    onStdout: (chunk: string) => (text += chunk),
  } as never);
  await run.wait();
  return text.trim().replace(/\s+/gu, " ");
};
const results = {
  captured,
  streamed: streamed.trim(),
  "agent exec: cmd /c dir /b": await agentRun("cmd /d /c dir /b"),
  "agent exec: (Get-ChildItem).Name": await agentRun("(Get-ChildItem).Name"),
  "agent exec: Windows PowerShell 5.1": await agentRun("", [
    "powershell.exe",
    ...shellArgs,
    "(Get-ChildItem).Name",
  ]),
  "agent exec: node UTF-8": await agentRun(
    `& '${process.execPath}' -e "console.log(require('fs').readdirSync('.')[0])"`,
  ),
  "utf8 child": utf8,
};
console.log(`PROOF ${label} | ${page} | ${shell} | file ${name}`);
for (const [key, value] of Object.entries(results))
  console.log(
    `PROOF ${label} |   ${value.includes(name) ? "OK     " : "GARBLED"} ${key}: ${value}`,
  );
process.exit(0);
