import { existsSync, readdirSync, readFileSync } from "node:fs";

/**
 * TypeScript compiles each package to .build/, then Rollup writes the published dist/.
 * Dependencies are never bundled, so apps can deduplicate, audit and update the cryptography themselves.
 */
const packages = readdirSync("packages").filter((name) => existsSync(`packages/${name}/src/index.ts`));

export default packages.map((name) => {
  const { dependencies = {}, peerDependencies = {} } = JSON.parse(readFileSync(`packages/${name}/package.json`, "utf8"));
  const external = Object.keys({ ...dependencies, ...peerDependencies });
  return {
    input: `packages/${name}/.build/index.js`,
    external: (id) => id.startsWith("node:") || external.some((dep) => id === dep || id.startsWith(`${dep}/`)),
    // An import nobody declared is an error, not a warning.
    onwarn: (warning) => { throw new Error(warning.message); },
    output: { dir: `packages/${name}/dist`, format: "es", preserveModules: true },
  };
});
