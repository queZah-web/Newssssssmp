import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { lintUi } from "./ui.ts";
import { loadVanilla } from "./vanilla.ts";
import { stripTsComments } from "./jsonc.ts";

/**
 * DIMENSIONAL TRADER pack validator (run by `npm run build` and `npm run lint`).
 *
 * Checks
 *  1. every JSON file in packs/ is strict JSON
 *  2. JSON UI references, textures, bindings, protocol markers (tools/lint/ui.ts)
 *  3. language files: format, duplicates, reserved "§v" protocol code
 *  4. source: "§v" only inside src/ui/protocol.ts; every t("key") exists
 *  5. item atlas, item icons, sound definitions resolve to real files/sounds
 *  6. manifests: engine version and script module versions match package.json
 */
export interface LintReport {
  errors: string[];
  warnings: string[];
  checked: number;
}

type Obj = Record<string, unknown>;

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

export function parseLang(src: string): { entries: Map<string, string>; problems: string[] } {
  const entries = new Map<string, string>();
  const problems: string[] = [];
  src.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.startsWith("##")) return;
    const eq = line.indexOf("=");
    if (eq <= 0) {
      problems.push(`line ${i + 1}: not key=value`);
      return;
    }
    const key = line.slice(0, eq);
    let value = line.slice(eq + 1);
    const comment = value.indexOf("\t##");
    if (comment >= 0) value = value.slice(0, comment);
    if (entries.has(key)) problems.push(`line ${i + 1}: duplicate key ${key}`);
    if (/\s/.test(key)) problems.push(`line ${i + 1}: whitespace in key "${key}"`);
    entries.set(key, value);
  });
  return { entries, problems };
}

const ITEM_CATEGORIES = new Set(["construction", "equipment", "items", "nature", "none"]);

export function runLint(root: string): LintReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  let checked = 0;
  const packs = join(root, "packs");
  const rp = join(packs, "RP");
  const bp = join(packs, "BP");
  const rel = (p: string) => relative(root, p).split("\\").join("/");

  // ---- 1. strict JSON everywhere
  const json = new Map<string, unknown>();
  for (const file of walk(packs).filter((f) => f.endsWith(".json"))) {
    checked++;
    try {
      json.set(file, JSON.parse(readFileSync(file, "utf8")));
    } catch (e) {
      errors.push(`${rel(file)}: invalid JSON (${(e as Error).message})`);
    }
  }

  // sounds referenced by our sound definitions (for the vanilla snapshot)
  const soundDefsPath = join(rp, "sounds", "sound_definitions.json");
  const soundDefs = (json.get(soundDefsPath) as { sound_definitions?: Record<string, { sounds?: unknown[] }> }) ?? {};
  const usedSounds = new Set<string>();
  for (const def of Object.values(soundDefs.sound_definitions ?? {}))
    for (const s of def.sounds ?? []) usedSounds.add(typeof s === "string" ? s : String((s as Obj).name));

  // ---- 2. JSON UI (two passes: collect textures, then load vanilla subset)
  const first = lintUi(rp, undefined);
  const vanilla = loadVanilla(root, first.textures, usedSounds);
  if (!vanilla) warnings.push("vanilla index unavailable: vanilla UI references were not verified");
  const ui = lintUi(rp, vanilla);
  errors.push(...ui.errors);
  warnings.push(...ui.warnings);
  checked += ui.files;

  // ---- 3. language files
  for (const pack of [rp, bp]) {
    const langPath = join(pack, "texts", "en_US.lang");
    if (!existsSync(langPath)) {
      errors.push(`${rel(langPath)} missing`);
      continue;
    }
    checked++;
    const { entries, problems } = parseLang(readFileSync(langPath, "utf8"));
    for (const p of problems) errors.push(`${rel(langPath)}: ${p}`);
    for (const [k, v] of entries) if (v.includes("§v")) errors.push(`${rel(langPath)}: ${k} uses reserved protocol code §v`);
    for (const required of ["pack.name", "pack.description"])
      if (!entries.has(required)) errors.push(`${rel(langPath)}: missing ${required}`);
  }

  // ---- 4. sources
  const src = join(root, "src");
  const enPath = join(src, "lang", "en_US.ts");
  const enSource = existsSync(enPath) ? readFileSync(enPath, "utf8") : "";
  // keys of the EN object only (RAW_KEYS below it are pack/item names, not "dt." keys)
  const enBlock = enSource.split("export const RAW_KEYS")[0] ?? "";
  const enKeys = new Set([...enBlock.matchAll(/^\s*"([a-z0-9_.]+)"\s*:/gm)].map((m) => m[1] as string));
  const usedKeys = new Set<string>();
  const literals = new Set<string>();
  for (const file of walk(src).filter((f) => f.endsWith(".ts"))) {
    checked++;
    const code = stripTsComments(readFileSync(file, "utf8"));
    if (!file.endsWith(join("ui", "protocol.ts")) && code.includes("§v"))
      errors.push(`${rel(file)}: "§v" is reserved for src/ui/protocol.ts`);
    for (const m of code.matchAll(/\b(?:t|msg)\(\s*"([a-z0-9_.]+)"/g)) usedKeys.add(m[1] as string);
    if (file !== enPath) for (const m of code.matchAll(/"([a-z0-9_]+(?:\.[a-z0-9_]+)+)"/g)) literals.add(m[1] as string);
  }
  if (enSource) {
    for (const k of usedKeys) if (!enKeys.has(k)) errors.push(`lang key "${k}" used in src but missing in src/lang/en_US.ts`);
    // every key must be referenced somewhere (typed records count): dead strings rot
    for (const k of enKeys) if (!literals.has(k)) warnings.push(`lang key "${k}" is never used`);
  }

  // ---- 5. item atlas, item icons, sounds
  const atlasPath = join(rp, "textures", "item_texture.json");
  const atlas = json.get(atlasPath) as { texture_data?: Record<string, { textures: string | string[] }> } | undefined;
  const atlasNames = new Set(Object.keys(atlas?.texture_data ?? {}));
  for (const [name, entry] of Object.entries(atlas?.texture_data ?? {})) {
    const paths = Array.isArray(entry.textures) ? entry.textures : [entry.textures];
    for (const p of paths) if (!existsSync(join(rp, `${p}.png`))) errors.push(`item_texture.json: ${name} -> ${p}.png missing`);
  }
  for (const file of walk(join(bp, "items")).filter((f) => f.endsWith(".json"))) {
    const item = json.get(file) as { "minecraft:item"?: { components?: Obj } } | undefined;
    const icon = item?.["minecraft:item"]?.components?.["minecraft:icon"];
    const iconName = typeof icon === "string" ? icon : ((icon as { textures?: { default?: string } })?.textures?.default ?? "");
    if (iconName && !atlasNames.has(iconName)) errors.push(`${rel(file)}: icon "${iconName}" not in item_texture.json`);
    const menu = (item?.["minecraft:item"] as { description?: { menu_category?: { category?: string; group?: string } } } | undefined)
      ?.description?.menu_category;
    if (menu?.category && !ITEM_CATEGORIES.has(menu.category))
      errors.push(`${rel(file)}: unknown menu_category.category "${menu.category}"`);
    // custom groups ("dt:...") need an item catalog entry; vanilla ones must exist
    if (menu?.group && !menu.group.startsWith("dt:") && vanilla?.itemGroups?.length && !vanilla.itemGroups.includes(menu.group))
      errors.push(`${rel(file)}: creative group "${menu.group}" does not exist in vanilla`);
  }
  if (vanilla) {
    const known = new Set(vanilla.sounds);
    for (const s of usedSounds) {
      const ours = ["ogg", "fsb", "wav"].some((ext) => existsSync(join(rp, `${s}.${ext}`)));
      if (!ours && !known.has(s)) errors.push(`sound_definitions.json: sound file "${s}" not found in vanilla or RP`);
    }
  }

  // ---- 6. manifests vs package.json
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { devDependencies: Record<string, string> };
  const bpManifest = json.get(join(bp, "manifest.json")) as
    | { header: { min_engine_version: number[] }; dependencies: Array<{ module_name?: string; version?: unknown }> }
    | undefined;
  if (bpManifest) {
    const [a = 0, b = 0, c = 0] = bpManifest.header.min_engine_version;
    if (a * 1e6 + b * 1e3 + c < 1 * 1e6 + 26 * 1e3 + 70) errors.push("BP min_engine_version must be >= 1.26.70");
    for (const dep of bpManifest.dependencies) {
      if (!dep.module_name) continue;
      const want = pkg.devDependencies[dep.module_name];
      if (want && want !== dep.version) errors.push(`BP manifest ${dep.module_name} ${String(dep.version)} != package.json ${want}`);
    }
  }

  return { errors, warnings, checked };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const report = runLint(root);
  for (const w of report.warnings) console.log(`warn: ${w}`);
  for (const e of report.errors) console.error(`ERROR: ${e}`);
  console.log(`${report.checked} files checked: ${report.errors.length} errors, ${report.warnings.length} warnings`);
  process.exit(report.errors.length ? 1 : 0);
}
