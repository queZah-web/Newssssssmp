/**
 * Minimal typed DSL for emitting Bedrock JSON UI.
 *
 * Every JSON UI file of the add-on is generated from TypeScript so that
 * colors, sizes, texture paths and protocol markers come from one source of
 * truth (tools/ui/theme.ts + src/ui/protocol.ts) and can never drift apart.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type El = { [key: string]: Json };
export type Child = Record<string, El>;
export type Size = [number | string, number | string];

/** A named child entry for a "controls" array. */
export function c(name: string, el: El): Child {
  return { [name]: el };
}

/** Bedrock binding expression helpers (string subtraction marker tests). */
export function has(prop: string, ...markers: string[]): string {
  return `(not ((${prop}${markers.map((m) => ` - '${m}'`).join("")}) = ${prop}))`;
}
export function lacks(prop: string, ...markers: string[]): string {
  return `((${prop}${markers.map((m) => ` - '${m}'`).join("")}) = ${prop})`;
}
export function and(...exprs: string[]): string {
  return exprs.length === 1 ? (exprs[0] as string) : `(${exprs.join(" and ")})`;
}
export function or(...exprs: string[]): string {
  return exprs.length === 1 ? (exprs[0] as string) : `(${exprs.join(" or ")})`;
}

/** view binding: expression -> property */
export function view(expr: string, target = "#visible", source?: string): El {
  const b: El = { binding_type: "view", source_property_name: expr, target_property_name: target };
  if (source) b.source_control_name = source;
  return b;
}

/** global binding */
export function global(name: string, override?: string, condition?: string): El {
  const b: El = { binding_name: name };
  if (override) b.binding_name_override = override;
  if (condition) b.binding_condition = condition;
  return b;
}

/** collection binding on a named collection */
export function coll(collection: string, name: string, override?: string): El {
  const b: El = { binding_name: name, binding_type: "collection", binding_collection_name: collection };
  if (override) b.binding_name_override = override;
  return b;
}

export function collDetails(collection: string): El {
  return { binding_type: "collection_details", binding_collection_name: collection };
}

export function panel(size: Size, controls: Child[] = [], extra: El = {}): El {
  return { type: "panel", size, ...extra, ...(controls.length ? { controls } : {}) };
}

export function stack(orientation: "vertical" | "horizontal", size: Size, controls: Child[], extra: El = {}): El {
  return { type: "stack_panel", orientation, size, ...extra, ...(controls.length ? { controls } : {}) };
}

export function image(texture: string, size: Size, extra: El = {}): El {
  return { type: "image", texture, size, ...extra };
}

export function pad(w: number | string, h: number | string): El {
  return { type: "panel", size: [w, h] };
}
