import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_MARKERS, KIND, MARK, TEMPLATE } from "../../src/ui/protocol.ts";
import { parseJsonc } from "./jsonc.ts";
import type { VanillaIndex } from "./vanilla.ts";

/**
 * Static validation of our JSON UI files:
 *  - every element reference (name@ns.element, control_ids, grid templates,
 *    "@anim" properties, element-valued variables) resolves to an element in
 *    our namespaces or in vanilla
 *  - every texture exists (our RP or vanilla)
 *  - control types, anchors, fonts, easings, binding fields and modification
 *    operations use valid values
 *  - binding expressions are balanced and every formatting-code literal they
 *    test is a marker of the UI protocol (src/ui/protocol.ts)
 */
export interface UiLintResult {
  errors: string[];
  warnings: string[];
  files: number;
  references: number;
  textures: Set<string>;
}

const TYPES = new Set([
  "panel", "stack_panel", "image", "label", "button", "grid", "factory", "input_panel", "custom",
  "scroll_view", "scrollbar_box", "scrollbar_track", "toggle", "slider", "slider_box", "edit_box",
  "dropdown", "screen", "selection_wheel", "collection_panel",
]);
const ANCHORS = new Set([
  "top_left", "top_middle", "top_right", "left_middle", "center", "right_middle",
  "bottom_left", "bottom_middle", "bottom_right",
]);
const FONTS = new Set(["default", "rune", "unicode", "smooth", "MinecraftTen"]);
const EASINGS = new Set([
  "linear", "step", "spring",
  ...["quad", "cubic", "quart", "quint", "sine", "expo", "circ", "bounce", "back", "elastic"].flatMap((e) => [
    `in_${e}`, `out_${e}`, `in_out_${e}`,
  ]),
]);
const ANIM_TYPES = new Set(["alpha", "offset", "size", "flip_book", "uv", "color", "wait", "aseprite_flip_book", "clip"]);
const BINDING_KEYS = new Set([
  "binding_name", "binding_name_override", "binding_type", "binding_collection_name", "binding_collection_prefix",
  "binding_condition", "source_control_name", "source_property_name", "target_property_name", "resolve_sibling_scope",
]);
const BINDING_TYPES = new Set(["global", "view", "collection", "collection_details", "none"]);
const BINDING_CONDITIONS = new Set(["always", "always_when_visible", "visible", "once", "none", "visibility_changed"]);
const MOD_ARRAYS = new Set(["controls", "bindings", "button_mappings", "variables", "anims"]);
const MOD_OPS = new Set([
  "insert_back", "insert_front", "insert_after", "insert_before", "move_back", "move_front", "move_after",
  "move_before", "swap", "replace", "remove",
]);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

export function lintUi(rpDir: string, vanilla: VanillaIndex | undefined): UiLintResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const textures = new Set<string>();
  let references = 0;

  const defsPath = join(rpDir, "ui", "_ui_defs.json");
  if (!existsSync(defsPath)) return { errors: ["ui/_ui_defs.json missing"], warnings, files: 0, references, textures };
  const defs = parseJsonc<{ ui_defs: string[] }>(readFileSync(defsPath, "utf8")).ui_defs;
  const overrideFiles = ["ui/server_form.json", "ui/hud_screen.json"].filter((f) => existsSync(join(rpDir, f)));
  const files = [...defs, ...overrideFiles];

  // ---- collect element names: vanilla + ours
  const known = new Map<string, Set<string>>();
  for (const [ns, names] of Object.entries(vanilla?.namespaces ?? {})) known.set(ns, new Set(names));
  const docs: Array<{ file: string; ns: string; data: Obj; override: boolean }> = [];
  for (const file of files) {
    const path = join(rpDir, file);
    if (!existsSync(path)) {
      errors.push(`${file}: listed in _ui_defs.json but missing`);
      continue;
    }
    let data: Obj;
    try {
      data = parseJsonc<Obj>(readFileSync(path, "utf8"));
    } catch (e) {
      errors.push(`${file}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    const ns = data.namespace;
    if (typeof ns !== "string") {
      errors.push(`${file}: missing "namespace"`);
      continue;
    }
    const override = overrideFiles.includes(file);
    if (override && vanilla && !vanilla.namespaces[ns]) errors.push(`${file}: overrides unknown vanilla namespace "${ns}"`);
    const set = known.get(ns) ?? new Set<string>();
    for (const key of Object.keys(data)) {
      if (key === "namespace") continue;
      const name = key.split("@")[0] as string;
      if (override && vanilla && !set.has(name) && !key.includes("@"))
        warnings.push(`${file}: "${name}" is not a vanilla element of ${ns} (adds a new element)`);
      set.add(name);
    }
    known.set(ns, set);
    docs.push({ file, ns, data, override });
  }

  const vanillaTextures = new Set(vanilla?.textures ?? []);
  const canCheckVanilla = (ns: string) => !!vanilla && (vanilla.namespaces[ns] !== undefined || ns.startsWith("dt_"));

  const checkRef = (ref: string, ctxNs: string, where: string) => {
    if (!ref || ref.startsWith("$")) return;
    const clean = ref.startsWith("@") ? ref.slice(1) : ref;
    const dot = clean.indexOf(".");
    const ns = dot < 0 ? ctxNs : clean.slice(0, dot);
    const name = dot < 0 ? clean : clean.slice(dot + 1);
    references++;
    const set = known.get(ns);
    if (!set) {
      if (ns.startsWith("dt_") || canCheckVanilla(ns)) errors.push(`${where}: unknown namespace "${ns}" in "${ref}"`);
      else warnings.push(`${where}: namespace "${ns}" not in vanilla snapshot; "${ref}" unchecked`);
      return;
    }
    if (!set.has(name)) errors.push(`${where}: unresolved element "${ns}.${name}"`);
  };

  const checkTexture = (tex: string, where: string) => {
    if (tex.startsWith("$")) return;
    textures.add(tex);
    const ours = ["png", "tga", "jpg"].some((ext) => existsSync(join(rpDir, `${tex}.${ext}`)));
    if (ours) return;
    if (vanillaTextures.has(tex)) return;
    if (tex.startsWith("textures/dt/") || vanilla) errors.push(`${where}: texture not found "${tex}"`);
  };

  const checkExpression = (expr: string, where: string) => {
    let depth = 0;
    let quote = false;
    for (const ch of expr) {
      if (ch === "'") quote = !quote;
      else if (!quote && ch === "(") depth++;
      else if (!quote && ch === ")") depth--;
      if (depth < 0) break;
    }
    if (depth !== 0 || quote) errors.push(`${where}: unbalanced expression ${expr}`);
    for (const m of expr.matchAll(/'([^']*)'/g)) {
      const lit = m[1] as string;
      if (!lit.includes("§")) continue;
      if (!isProtocolLiteral(lit)) errors.push(`${where}: literal '${lit}' is not a UI protocol marker`);
    }
  };

  const walk = (node: unknown, ns: string, where: string, inBindings = false): void => {
    if (Array.isArray(node)) {
      node.forEach((child, i) => walk(child, ns, `${where}[${i}]`, inBindings));
      return;
    }
    if (!isObj(node)) return;
    if (inBindings) {
      for (const key of Object.keys(node)) if (!BINDING_KEYS.has(key)) errors.push(`${where}: unknown binding field "${key}"`);
      const bt = node.binding_type;
      if (typeof bt === "string" && !bt.startsWith("$") && !BINDING_TYPES.has(bt)) errors.push(`${where}: bad binding_type "${bt}"`);
      const cond = node.binding_condition;
      if (typeof cond === "string" && !cond.startsWith("$") && !BINDING_CONDITIONS.has(cond))
        errors.push(`${where}: bad binding_condition "${cond}"`);
      if (typeof node.source_property_name === "string") checkExpression(node.source_property_name, where);
      if (bt === "view" && typeof node.target_property_name !== "string") errors.push(`${where}: view binding without target`);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      const at = `${where}.${key}`;
      if (key === "controls" && Array.isArray(value)) {
        value.forEach((entry, i) => {
          if (!isObj(entry)) return errors.push(`${at}[${i}]: control entry must be an object`);
          for (const [ckey, cval] of Object.entries(entry)) {
            const [, ref] = ckey.split("@");
            if (ref !== undefined) checkRef(ref, ns, `${at}[${i}] ${ckey}`);
            walk(cval, ns, `${at}[${i}].${ckey.split("@")[0]}`);
          }
        });
        continue;
      }
      if (key === "bindings") {
        if (Array.isArray(value)) walk(value, ns, at, true);
        else if (!(typeof value === "string" && value.startsWith("$"))) errors.push(`${at}: bindings must be an array`);
        continue;
      }
      if (key === "modifications" && Array.isArray(value)) {
        value.forEach((mod, i) => {
          if (!isObj(mod)) return;
          if (typeof mod.array_name === "string" && !MOD_ARRAYS.has(mod.array_name))
            errors.push(`${at}[${i}]: bad array_name "${mod.array_name}"`);
          if (typeof mod.operation !== "string" || !MOD_OPS.has(mod.operation))
            errors.push(`${at}[${i}]: bad operation "${String(mod.operation)}"`);
          const val = mod.value;
          if (mod.array_name === "controls" && Array.isArray(val)) walk({ controls: val }, ns, `${at}[${i}]`);
          else if (mod.array_name === "bindings" && Array.isArray(val)) walk(val, ns, `${at}[${i}].value`, true);
        });
        continue;
      }
      if (key === "factory" && isObj(value)) {
        const ids = value.control_ids;
        if (isObj(ids))
          for (const [id, ref] of Object.entries(ids))
            if (typeof ref === "string") checkRef(ref.includes("@") ? (ref.split("@")[1] as string) : ref, ns, `${at}.${id}`);
        if (typeof value.control_name === "string") checkRef(value.control_name, ns, `${at}.control_name`);
        continue;
      }
      if (typeof value === "string") {
        if (key === "type" && !value.startsWith("$") && !TYPES.has(value)) errors.push(`${at}: unknown control type "${value}"`);
        if ((key === "anchor_from" || key === "anchor_to") && !value.startsWith("$") && !ANCHORS.has(value))
          errors.push(`${at}: bad anchor "${value}"`);
        if (key === "font_type" && !value.startsWith("$") && !FONTS.has(value)) errors.push(`${at}: unknown font "${value}"`);
        if (key === "easing" && !EASINGS.has(value)) errors.push(`${at}: unknown easing "${value}"`);
        if (key === "anim_type" && !ANIM_TYPES.has(value)) errors.push(`${at}: unknown anim_type "${value}"`);
        if (key === "grid_item_template") checkRef(value, ns, at);
        if (value.startsWith("@")) checkRef(value, ns, at);
        if (value.startsWith("textures/")) checkTexture(value, at);
        if (key.startsWith("$") && /^[a-z_]+\.[a-z0-9_]+$/.test(value)) {
          const refNs = value.split(".")[0] as string;
          if (known.has(refNs)) checkRef(value, ns, at);
        }
        continue;
      }
      walk(value, ns, at);
    }
  };

  for (const doc of docs) {
    for (const [key, el] of Object.entries(doc.data)) {
      if (key === "namespace") continue;
      const [name, ref] = key.split("@");
      if (ref !== undefined) checkRef(ref, doc.ns, `${doc.file} ${key}`);
      walk(el, doc.ns, `${doc.file} ${name}`);
    }
  }

  // ---- protocol coverage: every template and kind has a route in the skin
  const formsText = docs
    .filter((d) => d.ns === "dt_forms")
    .map((d) => JSON.stringify(d.data))
    .join("");
  if (formsText) {
    for (const [k, t] of Object.entries(TEMPLATE)) {
      if (k === "LIST") continue; // list is the fallback route
      if (!formsText.includes(MARK + t)) errors.push(`dt_forms: template ${k} has no route`);
    }
    for (const [k, marker] of Object.entries(KIND)) if (!formsText.includes(marker)) errors.push(`dt_forms: kind ${k} never styled`);
  }

  return { errors, warnings, files: docs.length, references, textures };
}

/** A formatting literal is valid if it is a concatenation of protocol markers. */
export function isProtocolLiteral(lit: string): boolean {
  const markers = [...ALL_MARKERS].sort((a, b) => b.length - a.length);
  let rest = lit;
  while (rest.length) {
    const m = markers.find((x) => rest.startsWith(x));
    if (!m) return false;
    rest = rest.slice(m.length);
  }
  return true;
}
