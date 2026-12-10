// Copies the Pyodide runtime (Python compiled to WebAssembly) from node_modules
// into public/pyodide/<version>/ so the /learn classroom loads it from this
// site's own files. School networks often block the public CDNs.
// Runs automatically before `npm run dev` and `npm run build`.
import { cpSync, mkdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "pyodide");
const FILES = [
  "pyodide.js",
  "pyodide.asm.js",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];

if (!existsSync(join(source, "package.json"))) {
  console.error("copy-pyodide: node_modules/pyodide is missing. Run `npm install` first.");
  process.exit(1);
}

const { version } = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
const target = join(root, "public", "pyodide", version);
mkdirSync(target, { recursive: true });

let copied = 0;
for (const file of FILES) {
  const from = join(source, file);
  const to = join(target, file);
  if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
  cpSync(from, to);
  copied += 1;
}
console.log(`copy-pyodide: public/pyodide/${version}/ is ready (${copied} file(s) copied).`);
