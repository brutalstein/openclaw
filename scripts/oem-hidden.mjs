// Run the proof the way a background Gateway runs: in its own hidden console.
import { spawnSync } from "node:child_process";
const r = spawnSync(
  process.execPath,
  ["--import", "./scripts/tsx.mjs", "scripts/oem-proof.mts", ...process.argv.slice(2)],
  { windowsHide: true, encoding: "utf8", timeout: 90_000 },
);
process.stdout.write(r.stdout);
process.stderr.write(r.stderr.slice(-3000));
process.exit(r.status ?? 1);
