// Lets the tests import the extension's TypeScript sources directly, using Node's
// built-in type stripping (no build step and no test dependencies):
//   - extensionless relative imports ("./frontmatter") resolve to their .ts file
//   - "@raycast/api" and "@raycast/utils" resolve to small stand-ins, since the real ones only
//     work inside Raycast
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

// Frontmatter dates are written in local time, so the tests pin a zone with an offset
process.env.TZ = "America/Los_Angeles";

const mock = (name) => pathToFileURL(path.join(process.cwd(), "tests", "mocks", name)).href;
const standIns = { "@raycast/api": mock("raycast-api.ts"), "@raycast/utils": mock("raycast-utils.ts") };

// The project's own .ts files are ES modules; saying so up front spares Node from guessing
const asProjectModule = (resolved) =>
  resolved.url.endsWith(".ts") && !resolved.url.includes("/node_modules/")
    ? { ...resolved, format: "module-typescript" }
    : resolved;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (Object.hasOwn(standIns, specifier)) {
      return { url: standIns[specifier], format: "module-typescript", shortCircuit: true };
    }
    try {
      return asProjectModule(nextResolve(specifier, context));
    } catch (error) {
      if (specifier.startsWith("./") || specifier.startsWith("../")) {
        return asProjectModule(nextResolve(`${specifier}.ts`, context));
      }
      throw error;
    }
  },
});
