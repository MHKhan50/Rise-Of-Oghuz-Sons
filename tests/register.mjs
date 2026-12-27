// Lets Node's built-in test runner load the game's TypeScript modules, which import each other without extensions.
import { register } from "node:module";

register("./resolve-ts.mjs", import.meta.url);
