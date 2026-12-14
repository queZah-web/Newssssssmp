import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { commonNamespace } from "./common.ts";
import { formsNamespace, serverFormOverrides } from "./forms.ts";
import { hudNamespace, hudOverrides } from "./hud.ts";

/**
 * Writes every JSON UI file of the resource pack:
 *   ui/_ui_defs.json        registers our namespace files
 *   ui/server_form.json     modifications of vanilla "server_form"
 *   ui/hud_screen.json      modifications of vanilla "hud"
 *   ui/dt/dt_common.json    shared atoms        (namespace dt_common)
 *   ui/dt/dt_forms.json     form skin/templates (namespace dt_forms)
 *   ui/dt/dt_hud.json       HUD chip + toasts   (namespace dt_hud)
 * Returns the written relative paths.
 */
export const UI_FILES = {
  "ui/dt/dt_common.json": commonNamespace,
  "ui/dt/dt_forms.json": formsNamespace,
  "ui/dt/dt_hud.json": hudNamespace,
  "ui/server_form.json": serverFormOverrides,
  "ui/hud_screen.json": hudOverrides,
} as const;

/** JSON with short scalar arrays kept on one line (readable diffs, ~40% smaller). */
export function pretty(value: unknown, indent = ""): string {
  const next = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((v) => v === null || typeof v !== "object")) return `[${value.map((v) => JSON.stringify(v)).join(", ")}]`;
    if (value.length === 0) return "[]";
    return `[\n${value.map((v) => next + pretty(v, next)).join(",\n")}\n${indent}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    return `{\n${entries.map(([k, v]) => `${next}${JSON.stringify(k)}: ${pretty(v, next)}`).join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

export function generateUI(rpDir: string): string[] {
  const written: string[] = [];
  const write = (rel: string, data: unknown) => {
    const path = join(rpDir, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${pretty(data)}\n`);
    written.push(rel);
  };
  for (const [rel, build] of Object.entries(UI_FILES)) write(rel, build());
  write("ui/_ui_defs.json", {
    ui_defs: Object.keys(UI_FILES).filter((p) => p.startsWith("ui/dt/")),
  });
  return written;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const files = generateUI(join(root, "packs", "RP"));
  console.log(`${files.length} UI files written:\n  ${files.join("\n  ")}`);
}
