import { CLEAR, Canvas, hex, mix, type RGBA, withAlpha } from "./canvas.ts";
import { RARITY_HEX, TONE_HEX, TOKENS } from "./palette.ts";

/**
 * Procedural UI textures (9-slice panels, buttons, cards, chips, HUD).
 * Each entry produces a PNG plus, when sliced, the Bedrock texture metadata
 * file (<name>.json with nineslice_size/base_size) next to it.
 */
export interface UITexture {
  canvas: Canvas;
  nineslice?: number | [number, number, number, number];
}

interface PanelSpec {
  w: number;
  h: number;
  radius: number;
  top: RGBA;
  bottom: RGBA;
  border: RGBA;
  highlight?: RGBA;
  innerShadow?: RGBA;
  /** cyan corner brackets (premium tech look) */
  brackets?: RGBA;
  leftBar?: { color: RGBA; width: number };
  topStrip?: { color: RGBA; height: number };
}

function panel(s: PanelSpec): Canvas {
  const c = new Canvas(s.w, s.h);
  c.gradient(0, 0, s.w, s.h, s.top, s.bottom);
  if (s.topStrip) c.rect(0, 0, s.w, s.topStrip.height, s.topStrip.color);
  if (s.leftBar) c.rect(1, 1, s.leftBar.width, s.h - 2, s.leftBar.color);
  if (s.highlight) c.rect(s.radius, 1, s.w - s.radius * 2, 1, s.highlight, true);
  if (s.innerShadow) c.rect(1, 1, s.w - 2, 1, s.innerShadow, true);
  c.strokeRect(0, 0, s.w, s.h, s.border);
  if (s.brackets) {
    const b = s.brackets;
    const L = 3;
    for (let i = 0; i < L; i++) {
      c.set(2 + i, 2, b);
      c.set(2, 2 + i, b);
      c.set(s.w - 3 - i, 2, b);
      c.set(s.w - 3, 2 + i, b);
      c.set(2 + i, s.h - 3, b);
      c.set(2, s.h - 3 - i, b);
      c.set(s.w - 3 - i, s.h - 3, b);
      c.set(s.w - 3, s.h - 3 - i, b);
    }
  }
  c.roundCorners(s.radius);
  // re-draw the border along the rounded corners so the edge stays crisp
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      if (c.alpha(x, y) === 0) continue;
      const edge = c.alpha(x - 1, y) === 0 || c.alpha(x + 1, y) === 0 || c.alpha(x, y - 1) === 0 || c.alpha(x, y + 1) === 0;
      if (edge) c.set(x, y, s.border);
    }
  return c;
}

const T = (h: string, a = 1) => hex(h, a);

export function uiTextures(): Record<string, UITexture> {
  const out: Record<string, UITexture> = {};

  // ---- windows & panels
  out.window = {
    canvas: panel({
      w: 32,
      h: 32,
      radius: 3,
      top: T("#0F1829", 0.97),
      bottom: T(TOKENS.bg, 0.97),
      border: T(TOKENS.line),
      highlight: T(TOKENS.cyan, 0.5),
      brackets: T(TOKENS.cyan, 0.85),
    }),
    nineslice: 6,
  };
  {
    const c = new Canvas(32, 16);
    c.gradient(0, 0, 32, 16, T("#18294A"), T(TOKENS.bg2));
    c.rect(0, 15, 32, 1, T(TOKENS.cyan, 0.95));
    c.rect(0, 14, 32, 1, T(TOKENS.cyan, 0.18), true);
    c.rect(3, 0, 26, 1, T("#2E4E7A"));
    c.roundCorners(3);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 32; x++) {
        if (c.alpha(x, y) === 0) continue;
        if (c.alpha(x - 1, y) === 0 || c.alpha(x + 1, y) === 0 || c.alpha(x, y - 1) === 0) c.set(x, y, T(TOKENS.line));
      }
    for (let y = 4; y < 15; y++) {
      c.set(0, y, T(TOKENS.line));
      c.set(31, y, T(TOKENS.line));
    }
    // bottom corners are square: restore them
    c.set(0, 15, T(TOKENS.cyan, 0.95));
    c.set(31, 15, T(TOKENS.cyan, 0.95));
    out.header = { canvas: c, nineslice: [5, 5, 5, 4] };
  }
  out.inset = {
    canvas: panel({ w: 16, h: 16, radius: 2, top: T("#060A12", 0.85), bottom: T("#070C16", 0.85), border: T("#1A2B45") }),
    nineslice: 4,
  };
  out.hero = {
    canvas: panel({
      w: 32,
      h: 32,
      radius: 3,
      top: T("#13233D", 0.98),
      bottom: T("#0A1322", 0.98),
      border: T(TOKENS.line),
      highlight: T(TOKENS.cyan, 0.35),
      brackets: T(TOKENS.epic, 0.9),
    }),
    nineslice: 6,
  };
  {
    const c = new Canvas(8, 8).fill(T("#000000", 0.55));
    out.screen_dim = { canvas: c };
  }
  {
    const c = new Canvas(16, 1);
    for (let x = 0; x < 16; x++) {
      const t = 1 - Math.abs(x - 7.5) / 8;
      c.set(x, 0, withAlpha(T(TOKENS.cyan), 0.15 + 0.45 * t));
    }
    out.divider = { canvas: c };
  }

  // ---- buttons (generic / primary / danger)
  const button = (top: string, bottom: string, border: string, hl?: string, ba = 1) =>
    panel({
      w: 16,
      h: 16,
      radius: 2,
      top: T(top),
      bottom: T(bottom),
      border: T(border, ba),
      ...(hl ? { highlight: T(hl, 0.9) } : {}),
    });
  out.btn_default = { canvas: button("#1A2D4A", "#12203A", "#2B4468", "#3D5F8C"), nineslice: 4 };
  out.btn_hover = { canvas: button("#1F3756", "#172A47", TOKENS.cyan, "#7FE8FF"), nineslice: 4 };
  out.btn_pressed = { canvas: button("#0D1828", "#11203A", TOKENS.blue), nineslice: 4 };
  out.btn_locked = { canvas: button("#0E141F", "#0C121C", "#222C3D", undefined, 0.9), nineslice: 4 };
  out.btn_primary_default = { canvas: button("#1F7FFF", "#0F5ED1", TOKENS.cyan, "#8CC0FF", 0.9), nineslice: 4 };
  out.btn_primary_hover = { canvas: button("#3B95FF", "#1677FF", "#A8F0FF", "#C8E3FF"), nineslice: 4 };
  out.btn_primary_pressed = { canvas: button("#0D52B8", "#0D47B8", TOKENS.cyan), nineslice: 4 };
  out.btn_danger_default = { canvas: button("#5E1825", "#45101A", TOKENS.danger, "#8A2C3B", 0.85), nineslice: 4 };
  out.btn_danger_hover = { canvas: button("#7E2233", "#5A1622", "#FF8A94", "#B0485A"), nineslice: 4 };
  out.btn_danger_pressed = { canvas: button("#3E0E18", "#3A0D16", TOKENS.danger), nineslice: 4 };

  // ---- dashboard tiles
  const tile = (top: string, bottom: string, border: string, brackets?: string, hl?: string) =>
    panel({
      w: 24,
      h: 24,
      radius: 3,
      top: T(top, 0.97),
      bottom: T(bottom, 0.97),
      border: T(border),
      ...(brackets ? { brackets: T(brackets) } : {}),
      ...(hl ? { highlight: T(hl, 0.8) } : {}),
    });
  out.tile_default = { canvas: tile("#15253F", "#0D182A", TOKENS.line, undefined, "#2E4E7A"), nineslice: 6 };
  out.tile_hover = { canvas: tile("#1A2F50", "#11213A", TOKENS.cyan, TOKENS.cyan, "#7FE8FF"), nineslice: 6 };
  out.tile_pressed = { canvas: tile("#0B1524", "#0F1D31", TOKENS.blue, TOKENS.blue), nineslice: 6 };
  out.tile_locked = { canvas: tile("#0C121C", "#0A0F18", "#1C2638"), nineslice: 6 };
  {
    const c = tile("#103252", "#0C2238", TOKENS.cyan, "#A8F0FF", "#A8F0FF");
    c.strokeRect(1, 1, 22, 22, T(TOKENS.cyan, 0.55), true);
    out.tile_selected = { canvas: c, nineslice: 6 };
  }

  // ---- list rows
  out.row_default = {
    canvas: panel({ w: 16, h: 16, radius: 2, top: T("#121F35", 0.96), bottom: T("#0E182A", 0.96), border: T("#1E3354") }),
    nineslice: 4,
  };
  out.row_hover = {
    canvas: panel({
      w: 16,
      h: 16,
      radius: 2,
      top: T("#18304F", 0.98),
      bottom: T("#122540", 0.98),
      border: T(TOKENS.cyan),
      leftBar: { color: T(TOKENS.cyan), width: 2 },
    }),
    nineslice: 4,
  };
  out.row_pressed = {
    canvas: panel({
      w: 16,
      h: 16,
      radius: 2,
      top: T("#0B1524"),
      bottom: T("#0E1A2D"),
      border: T(TOKENS.blue),
      leftBar: { color: T(TOKENS.blue), width: 2 },
    }),
    nineslice: 4,
  };
  out.row_locked = {
    canvas: panel({ w: 16, h: 16, radius: 2, top: T("#0C121C", 0.9), bottom: T("#0A0F18", 0.9), border: T("#1A2232") }),
    nineslice: 4,
  };
  out.row_accent = {
    canvas: panel({
      w: 16,
      h: 16,
      radius: 2,
      top: T("#102A44", 0.98),
      bottom: T("#0C1F33", 0.98),
      border: T("#1E5A80"),
      leftBar: { color: T(TOKENS.cyan), width: 2 },
    }),
    nineslice: 4,
  };

  // ---- rarity cards and glows
  RARITY_HEX.forEach((h, i) => {
    out[`card_r${i}`] = {
      canvas: panel({
        w: 24,
        h: 24,
        radius: 3,
        top: T("#121E33", 0.98),
        bottom: T("#0A1220", 0.98),
        border: T(h, 0.95),
        topStrip: { color: T(h), height: 3 },
      }),
      nineslice: 6,
    };
    const g = new Canvas(32, 32);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16;
        const a = Math.max(0, 1 - d) ** 1.8 * 0.55;
        if (a > 0.004) g.set(x, y, withAlpha(T(h), a));
      }
    out[`glow_r${i}`] = { canvas: g };
  });
  out.card_hover = {
    canvas: (() => {
      const c = new Canvas(24, 24);
      c.strokeRect(0, 0, 24, 24, T("#FFFFFF", 0.85));
      c.strokeRect(1, 1, 22, 22, T(TOKENS.cyan, 0.4));
      return c.roundCorners(3);
    })(),
    nineslice: 6,
  };

  // ---- chips (filters / tabs)
  out.chip_default = {
    canvas: panel({ w: 16, h: 16, radius: 6, top: T("#172943"), bottom: T("#122039"), border: T("#2B4468") }),
    nineslice: 6,
  };
  out.chip_hover = {
    canvas: panel({ w: 16, h: 16, radius: 6, top: T("#1C3352"), bottom: T("#162A46"), border: T(TOKENS.cyan) }),
    nineslice: 6,
  };
  out.chip_selected = {
    canvas: panel({ w: 16, h: 16, radius: 6, top: T("#0F4466"), bottom: T("#0C3350"), border: T(TOKENS.cyan), highlight: T("#A8F0FF", 0.7) }),
    nineslice: 6,
  };

  // ---- HUD
  out.hud_chip = {
    canvas: panel({ w: 16, h: 16, radius: 4, top: T(TOKENS.bg, 0.74), bottom: T(TOKENS.bg, 0.8), border: T(TOKENS.cyan, 0.5) }),
    nineslice: 5,
  };
  TONE_HEX.forEach((h, i) => {
    out[`toast_t${i}`] = {
      canvas: panel({
        w: 32,
        h: 24,
        radius: 3,
        top: T("#101A2B", 0.95),
        bottom: T("#0A111E", 0.95),
        border: T(h, 0.7),
        leftBar: { color: T(h), width: 3 },
        highlight: T(h, 0.3),
      }),
      nineslice: [7, 6, 6, 6],
    };
  });
  // neutral toast background; the tone is shown by a tinted accent bar + icon drawn by the UI
  out.toast_bg = {
    canvas: panel({
      w: 32,
      h: 24,
      radius: 3,
      top: T("#121E33", 0.94),
      bottom: T("#0A111E", 0.94),
      border: T("#2A4A78"),
      highlight: T(TOKENS.cyan, 0.18),
    }),
    nineslice: [6, 6, 6, 6],
  };
  // pure white 4x4: tinted at runtime with the JSON UI "color" property (rarity strips, tone bars)
  out.white = { canvas: new Canvas(4, 4).fill(T("#FFFFFF")) };
  out.badge = {
    canvas: panel({ w: 16, h: 16, radius: 7, top: T("#FF6B78"), bottom: T("#E23A4A"), border: T("#9E1C2B") }),
    nineslice: 7,
  };
  out.progress_bg = {
    canvas: panel({ w: 16, h: 6, radius: 2, top: T("#060A12", 0.9), bottom: T("#0A101C", 0.9), border: T("#1E3354") }),
    nineslice: 2,
  };
  out.progress_fill = {
    canvas: (() => {
      const c = new Canvas(16, 6);
      for (let x = 0; x < 16; x++) c.rect(x, 0, 1, 6, mix(T(TOKENS.blue), T(TOKENS.cyan), x / 15));
      c.rect(0, 1, 16, 1, T("#FFFFFF", 0.35), true);
      return c.roundCorners(2);
    })(),
    nineslice: 2,
  };
  // scrollbar: thin dark rail + cyan handle (replaces vanilla grey ScrollRail/ScrollHandle)
  out.scroll_track = {
    canvas: (() => {
      const c = new Canvas(3, 8).fill(T("#0A1220", 0.9));
      c.rect(1, 0, 1, 8, T("#1E3354"));
      return c;
    })(),
    nineslice: [1, 2, 1, 2],
  };
  out.scroll_handle = {
    canvas: (() => {
      const c = new Canvas(4, 8);
      for (let y = 0; y < 8; y++) c.rect(0, y, 4, 1, mix(T(TOKENS.cyan), T(TOKENS.blue), y / 7));
      c.rect(0, 0, 1, 8, T("#FFFFFF", 0.35), true);
      return c.roundCorners(1);
    })(),
    nineslice: [1, 2, 1, 2],
  };
  // section label underline used by list headers
  out.section_line = {
    canvas: (() => {
      const c = new Canvas(16, 2);
      for (let x = 0; x < 16; x++) c.rect(x, 0, 1, 1, mix(T(TOKENS.cyan), T(TOKENS.line), x / 15));
      c.rect(0, 1, 16, 1, T("#000000", 0.25));
      return c;
    })(),
    nineslice: [1, 0, 8, 0],
  };
  out.transparent = { canvas: new Canvas(4, 4).fill(CLEAR) };
  return out;
}
