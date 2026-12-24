import { readdirSync, rmSync } from "node:fs";

for (const name of readdirSync("packages")) {
  for (const dir of [".build", "dist"]) rmSync(`packages/${name}/${dir}`, { recursive: true, force: true });
}
