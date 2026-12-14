import { floats, RARITY_HEX, TOKENS, TONE_HEX } from "../art/palette.ts";

/**
 * JSON UI design tokens. Colors come from the same palette as the generated
 * textures (tools/art/palette.ts), so a label tint and a texture never drift.
 */
export const COLOR = {
  white: floats(TOKENS.white),
  text2: floats(TOKENS.text2),
  silver: floats(TOKENS.silver),
  cyan: floats(TOKENS.cyan),
  blue: floats(TOKENS.blue),
  epic: floats(TOKENS.epic),
  legendary: floats(TOKENS.legendary),
  danger: floats(TOKENS.danger),
} as const;

export const RARITY_COLORS = RARITY_HEX.map((h) => floats(h));
export const TONE_COLORS = TONE_HEX.map((h) => floats(h));
/** Icon shown for each tone (info, success, warning, error, rare). */
export const TONE_ICONS = ["info", "success", "warning", "error", "discovery"] as const;

export const TEX = (name: string): string => `textures/dt/ui/${name}`;
export const ICON = (name: string): string => `textures/dt/icons/${name}`;

/**
 * Layout metrics in UI units (1 unit = 1 GUI pixel).
 *
 * Reference viewports: phones ~[320, 210], desktop ~[376, 250] at default GUI
 * scale. The main window fills the screen minus a margin and is capped at
 * WINDOW_MAX on large screens, so every template is designed for ~300x190.
 */
export const SIZE = {
  windowMargin: 8,
  windowMax: [420, 262] as [number, number],
  formMax: [360, 262] as [number, number],
  dialogMax: [270, 400] as [number, number],
  header: 22,
  close: 18,
  nav: [54, 18] as [number, number],
  row: 30,
  action: 24,
  compact: 20,
  gap: 2,
  tile: { w: "33.33%", h: 58 },
  card: { w: "25%", h: 76 },
  sidebar: "32%",
  avatar: 62,
  toolbar: 22,
  toastWidth: 154,
} as const;

export const FONT = {
  title: "MinecraftTen",
  body: "default",
} as const;
