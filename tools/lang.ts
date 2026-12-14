import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EN, RAW_KEYS } from "../src/lang/en_US.ts";

/**
 * Writes RP/texts/en_US.lang from src/lang/en_US.ts.
 * Script keys get the "dt." prefix; RAW_KEYS (pack/item names) are verbatim.
 * Returns the number of keys written.
 */
export function generateLang(textsDir: string): number {
  const escape = (v: string) => v.replace(/\r?\n/g, "\\n");
  const lines: string[] = [
    "## DIMENSIONAL TRADER - generated from src/lang/en_US.ts by tools/lang.ts. Do not edit by hand.",
    "",
  ];
  for (const [k, v] of Object.entries(RAW_KEYS)) lines.push(`${k}=${escape(v)}`);
  lines.push("");
  let group = "";
  for (const [k, v] of Object.entries(EN)) {
    const g = k.split(".")[0] ?? "";
    if (g !== group) {
      lines.push(`## ${g}`);
      group = g;
    }
    lines.push(`dt.${k}=${escape(v)}`);
  }
  const path = join(textsDir, "en_US.lang");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join("\n")}\n`);
  return Object.keys(EN).length + Object.keys(RAW_KEYS).length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  console.log(`${generateLang(join(root, "packs", "RP", "texts"))} keys written`);
}
