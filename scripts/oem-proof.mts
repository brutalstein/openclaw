import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onDecodedOutput } from "../src/process/decoded-output.js";
import { runCommandWithTimeout } from "../src/process/exec.js";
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
console.log(
  `PROOF ${label} | ${page} | file ${name} | bytes ${raw} | captured ${captured} | streamed ${streamed.trim()} | utf8 child ${utf8} | ${captured === name && streamed.trim() === name && utf8 === name ? "OK" : "GARBLED"}`,
);
process.exit(0);
