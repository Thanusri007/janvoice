import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

process.env.FIREBASE_STATIC_EXPORT = "1";
// Strict zero-cost deployment: ship only the static website, with no voice API.
process.env.NEXT_PUBLIC_API_URL = "";
process.env.NEXT_PUBLIC_VOICE_API_ENABLED = "false";

const nextCli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const result = spawnSync(process.execPath, [nextCli, "build"], {
  stdio: "inherit",
  env: process.env,
});

process.exit(result.status ?? 1);
