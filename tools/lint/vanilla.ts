import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseJsonc } from "./jsonc.ts";

/**
 * Index of vanilla JSON UI elements and textures, used to validate references
 * from our UI files ("@common.button", "server_form.generated_contents", ...).
 *
 * Source of truth: Mojang's bedrock-samples resource pack (set DT_VANILLA_RP
 * or keep a checkout at ../mojang/bedrock-samples/resource_pack). When it is
 * available the snapshot (tools/lint/vanilla-snapshot.json) is refreshed for
 * the namespaces we depend on, so the lint also works on machines without it.
 */
export interface VanillaIndex {
  source: string;
  /** namespace -> element names */
  namespaces: Record<string, string[]>;
  /** texture paths (without extension) that exist in vanilla */
  textures: string[];
  /** sound file paths referenced by vanilla sound_definitions (without extension) */
  sounds: string[];
  /** creative inventory groups ("minecraft:itemGroup.name.sword") */
  itemGroups?: string[];
}

/** Namespaces our UI may reference; the snapshot stores only these. */
export const SNAPSHOT_NAMESPACES = ["common", "common_buttons", "common_dialogs", "server_form", "hud", "settings_common"];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

export function locateVanilla(root: string): string | undefined {
  const candidates = [process.env.DT_VANILLA_RP, join(root, "..", "mojang", "bedrock-samples", "resource_pack")];
  return candidates.find((p): p is string => !!p && existsSync(join(p, "ui", "_ui_defs.json")));
}

export function indexVanilla(rpDir: string): VanillaIndex {
  const namespaces: Record<string, Set<string>> = {};
  for (const file of walk(join(rpDir, "ui"))) {
    if (!file.endsWith(".json")) continue;
    let data: unknown;
    try {
      data = parseJsonc(readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) continue;
    const ns = (data as { namespace?: string }).namespace;
    if (!ns) continue;
    const set = (namespaces[ns] ??= new Set());
    for (const key of Object.keys(data)) if (key !== "namespace") set.add(key.split("@")[0] as string);
  }
  const textures = walk(join(rpDir, "textures"))
    .filter((f) => /\.(png|tga|jpg|jpeg)$/i.test(f))
    .map((f) => relative(rpDir, f).split("\\").join("/").replace(/\.(png|tga|jpg|jpeg)$/i, ""));
  const sounds: string[] = [];
  const soundDefs = join(rpDir, "sounds", "sound_definitions.json");
  if (existsSync(soundDefs)) {
    const defs = parseJsonc<{ sound_definitions?: Record<string, { sounds?: Array<string | { name: string }> }> }>(
      readFileSync(soundDefs, "utf8"),
    );
    for (const def of Object.values(defs.sound_definitions ?? {}))
      for (const s of def.sounds ?? []) sounds.push(typeof s === "string" ? s : s.name);
  }
  const itemGroups: string[] = [];
  const lang = join(rpDir, "texts", "en_US.lang");
  if (existsSync(lang))
    for (const m of readFileSync(lang, "utf8").matchAll(/^itemGroup\.name\.([A-Za-z0-9_]+)=/gm)) itemGroups.push(`minecraft:itemGroup.name.${m[1]}`);
  return {
    source: rpDir,
    itemGroups: [...new Set(itemGroups)].sort(),
    namespaces: Object.fromEntries(Object.entries(namespaces).map(([k, v]) => [k, [...v].sort()])),
    textures,
    sounds: [...new Set(sounds)].sort(),
  };
}

const SNAPSHOT = (root: string) => join(root, "tools", "lint", "vanilla-snapshot.json");

/**
 * Loads the vanilla index: live from bedrock-samples when present (and then
 * refreshes the snapshot with the subset we use), otherwise from the snapshot.
 */
export function loadVanilla(root: string, usedTextures: Set<string>, usedSounds: Set<string>): VanillaIndex | undefined {
  const dir = locateVanilla(root);
  if (dir) {
    const full = indexVanilla(dir);
    const tag = readVersionTag(dir);
    const snapshot: VanillaIndex = {
      source: `Mojang/bedrock-samples ${tag}`.trim(),
      namespaces: Object.fromEntries(SNAPSHOT_NAMESPACES.map((n) => [n, full.namespaces[n] ?? []])),
      textures: full.textures.filter((t) => usedTextures.has(t)),
      sounds: full.sounds.filter((s) => usedSounds.has(s)),
      itemGroups: full.itemGroups ?? [],
    };
    writeFileSync(SNAPSHOT(root), `${JSON.stringify(snapshot, null, 1)}\n`);
    return full;
  }
  if (existsSync(SNAPSHOT(root))) return JSON.parse(readFileSync(SNAPSHOT(root), "utf8")) as VanillaIndex;
  return undefined;
}

function readVersionTag(rpDir: string): string {
  const versionFile = join(rpDir, "..", "version.json");
  if (existsSync(versionFile)) {
    try {
      const v = JSON.parse(readFileSync(versionFile, "utf8")) as { latest?: { version?: string } };
      if (v.latest?.version) return `v${v.latest.version}`;
    } catch {
      /* ignore */
    }
  }
  return "";
}
