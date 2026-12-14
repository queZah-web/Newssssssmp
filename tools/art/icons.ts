import { CLEAR, Canvas, hex, lighten, type RGBA } from "./canvas.ts";
import { C, RARITY_HEX } from "./palette.ts";

/**
 * Icon library. Every icon is drawn on a 16x16 grid with shape primitives,
 * then finished by the same pipeline (bevel shading + dark outline), which
 * keeps the whole set visually consistent with Minecraft's item style.
 *
 * Naming: icons are referenced as textures/dt/icons/<name> (32x32, 2x upscale)
 * and, for a subset, as inline glyphs (font/glyph_E1.png).
 */
export interface IconDef {
  draw: (c: Canvas) => void;
  /** default true */
  bevel?: boolean;
  /** default true */
  outline?: boolean;
}

const thick = (c: Canvas, x0: number, y0: number, x1: number, y1: number, col: RGBA) => {
  c.line(x0, y0, x1, y1, col);
  c.line(x0 + 1, y0, x1 + 1, y1, col);
};

const clearDisc = (c: Canvas, cx: number, cy: number, r: number) => c.disc(cx, cy, r, CLEAR);

export const ICONS: Record<string, IconDef> = {
  // ------------------------------------------------------------- navigation
  dashboard: {
    draw: (c) => {
      c.rect(2, 2, 5, 5, C.cyan);
      c.rect(9, 2, 5, 5, C.blue);
      c.rect(2, 9, 5, 5, C.blue);
      c.rect(9, 9, 5, 5, C.violet);
    },
  },
  back: {
    draw: (c) => {
      c.poly(
        [
          [2, 8],
          [8, 2],
          [8, 5.5],
          [14, 5.5],
          [14, 10.5],
          [8, 10.5],
          [8, 14],
        ],
        C.white,
      );
    },
    bevel: false,
  },
  close: {
    draw: (c) => {
      for (let i = 0; i < 10; i++) {
        c.rect(3 + i, 3 + i, 2, 2, C.white);
        c.rect(11 - i, 3 + i, 2, 2, C.white);
      }
    },
    bevel: false,
  },
  // ------------------------------------------------------------- systems
  dimensions: {
    draw: (c) => {
      c.disc(8, 8, 5.6, C.blue);
      c.disc(6.5, 6.5, 2.2, C.cyan);
      c.disc(6, 6, 0.9, C.cyanLt);
      c.poly(
        [
          [0.5, 10.5],
          [15.5, 6],
          [15.5, 7.6],
          [0.5, 12.1],
        ],
        C.gold,
      );
    },
  },
  portal: {
    draw: (c) => {
      c.rect(3, 1, 10, 14, C.violetDk);
      c.rect(3, 1, 2, 14, C.violet);
      c.rect(5, 3, 6, 10, C.cyan);
      for (let y = 3; y < 13; y++) {
        const x = 5 + ((y * 2) % 6);
        c.set(x, y, C.cyanLt);
        c.set(((x - 5 + 3) % 6) + 5, y, C.blue);
      }
    },
  },
  transport: {
    draw: (c) => {
      c.poly(
        [
          [6, 4],
          [8, 0.6],
          [10, 4],
        ],
        C.red,
      );
      c.rect(6, 4, 4, 8, C.silver);
      c.disc(8, 7, 1.3, C.cyan);
      c.poly(
        [
          [6, 8],
          [2.5, 13],
          [6, 12],
        ],
        C.blue,
      );
      c.poly(
        [
          [10, 8],
          [13.5, 13],
          [10, 12],
        ],
        C.blue,
      );
      c.rect(7, 12, 2, 3, C.gold);
      c.set(7, 14, C.goldLt);
    },
  },
  wallet: {
    draw: (c) => {
      c.rect(4, 1, 7, 3, C.white);
      c.rect(1, 4, 14, 10, C.blue);
      c.rect(1, 4, 14, 2, C.cyan);
      c.rect(9, 7, 6, 4, C.deep);
      c.rect(12, 8, 2, 2, C.gold);
    },
  },
  market: {
    draw: (c) => {
      c.ring(8, 5, 2, 3.4, C.silver);
      c.rect(3, 5, 10, 10, C.cyan);
      c.rect(3, 8, 10, 2, C.white);
      c.rect(3, 13, 10, 2, C.blue);
    },
  },
  trading: {
    draw: (c) => {
      c.rect(2, 4, 8, 3, C.cyan);
      c.poly(
        [
          [10, 1.5],
          [14.5, 5.5],
          [10, 9.5],
        ],
        C.cyan,
      );
      c.rect(6, 10, 8, 3, C.violet);
      c.poly(
        [
          [6, 7.5],
          [1.5, 11.5],
          [6, 15.5],
        ],
        C.violet,
      );
    },
  },
  items: {
    draw: (c) => {
      c.rect(2, 5, 12, 9, C.bronze);
      c.rect(2, 3, 12, 4, C.gold);
      c.rect(2, 7, 12, 1, C.brown);
      c.rect(7, 6, 2, 3, C.goldLt);
    },
  },
  npc: {
    draw: (c) => {
      c.rect(4, 6, 8, 8, C.skin);
      c.rect(3, 4, 10, 2, C.violetDk);
      c.rect(5, 1, 6, 4, C.violet);
      c.rect(5, 4, 6, 1, C.gold);
      c.set(6, 8, C.k);
      c.set(9, 8, C.k);
      c.rect(6, 11, 4, 1, C.brown);
    },
  },
  shipping: {
    draw: (c) => {
      c.rect(4, 5, 10, 9, hex("#B07A3A"));
      c.rect(4, 5, 10, 3, hex("#CF9A57"));
      c.rect(8, 5, 2, 9, C.goldLt);
      c.rect(0, 7, 3, 1, C.cyan);
      c.rect(1, 10, 2, 1, C.cyan);
    },
  },
  warehouse: {
    draw: (c) => {
      c.poly(
        [
          [0.6, 7.5],
          [8, 1.4],
          [15.4, 7.5],
        ],
        C.deep,
      );
      c.rect(2, 7, 12, 8, C.silver);
      c.rect(5, 9, 6, 6, C.navy2);
      c.rect(5, 10, 6, 1, C.grey);
      c.rect(5, 12, 6, 1, C.grey);
    },
  },
  corporation: {
    draw: (c) => {
      c.rect(1, 7, 4, 8, C.navy2);
      c.rect(11, 4, 4, 11, C.navy2);
      c.rect(5, 1, 6, 14, C.blue);
      for (let y = 3; y < 13; y += 2) {
        c.set(6, y, C.cyanLt);
        c.set(8, y, C.cyan);
        c.set(9, y, C.cyanLt);
      }
      c.set(2, 9, C.cyan);
      c.set(2, 11, C.cyan);
      c.set(12, 6, C.cyan);
      c.set(13, 9, C.cyan);
    },
  },
  research: {
    draw: (c) => {
      c.rect(6, 1, 4, 4, C.silver);
      c.poly(
        [
          [6, 5],
          [1.6, 14.4],
          [14.4, 14.4],
          [10, 5],
        ],
        C.silver,
      );
      c.poly(
        [
          [4, 9.5],
          [1.6, 14.4],
          [14.4, 14.4],
          [12, 9.5],
        ],
        C.green,
      );
      c.set(7, 11, C.white);
      c.set(9, 12, C.white);
      c.set(10, 10, C.white);
    },
  },
  auction: {
    draw: (c) => {
      c.poly(
        [
          [1.5, 5],
          [6, 0.8],
          [10.2, 5],
          [5.8, 9.2],
        ],
        C.bronze,
      );
      thick(c, 7, 7, 12, 12, C.brown);
      c.rect(8, 13, 7, 2, C.dgrey);
    },
  },
  discovery: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.silver);
      c.disc(8, 8, 5.2, C.navy);
      c.poly(
        [
          [8, 2.4],
          [10.4, 8],
          [5.6, 8],
        ],
        C.red,
      );
      c.poly(
        [
          [5.6, 8],
          [10.4, 8],
          [8, 13.6],
        ],
        C.white,
      );
      c.set(7, 7, C.gold);
      c.set(8, 7, C.gold);
    },
  },
  settings: {
    draw: (c) => {
      c.disc(8, 8, 5, C.silver);
      c.rect(7, 1, 2, 14, C.silver);
      c.rect(1, 7, 14, 2, C.silver);
      for (const [x, y] of [
        [3, 3],
        [11, 3],
        [3, 11],
        [11, 11],
      ] as const)
        c.rect(x, y, 2, 2, C.silver);
      clearDisc(c, 8, 8, 2);
    },
  },
  notifications: {
    draw: (c) => {
      c.poly(
        [
          [4, 11.5],
          [4.6, 5],
          [8, 2],
          [11.4, 5],
          [12, 11.5],
        ],
        C.gold,
      );
      c.rect(2, 11, 12, 2, C.gold);
      c.disc(8, 14, 1.3, C.goldLt);
      c.rect(7, 1, 2, 1, C.goldLt);
    },
  },
  admin: {
    draw: (c) => {
      c.poly(
        [
          [2, 1.5],
          [14, 1.5],
          [14, 8],
          [8, 14.6],
          [2, 8],
        ],
        C.blue,
      );
      c.poly(
        [
          [8, 3.5],
          [9.2, 6.6],
          [12.2, 6.8],
          [9.8, 8.8],
          [10.6, 11.8],
          [8, 10],
          [5.4, 11.8],
          [6.2, 8.8],
          [3.8, 6.8],
          [6.8, 6.6],
        ],
        C.white,
      );
    },
  },
  monitor: {
    draw: (c) => {
      c.rect(1, 2, 14, 10, C.navy2);
      c.rect(2, 3, 12, 8, C.navy);
      const pts: Array<[number, number]> = [
        [2, 8],
        [5, 8],
        [6, 5],
        [8, 10],
        [10, 4],
        [11, 8],
        [13, 8],
      ];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i] as [number, number];
        const b = pts[i + 1] as [number, number];
        c.line(a[0], a[1], b[0], b[1], C.cyan);
      }
      c.rect(6, 12, 4, 2, C.grey);
      c.rect(4, 14, 8, 1, C.silver);
    },
    bevel: false,
  },
  showcase: {
    draw: (c) => {
      c.poly(
        [
          [7, 1],
          [8.6, 5.6],
          [13, 7],
          [8.6, 8.4],
          [7, 13],
          [5.4, 8.4],
          [1, 7],
          [5.4, 5.6],
        ],
        C.cyan,
      );
      c.poly(
        [
          [12.5, 9],
          [13.3, 11.2],
          [15.4, 12],
          [13.3, 12.8],
          [12.5, 15],
          [11.7, 12.8],
          [9.6, 12],
          [11.7, 11.2],
        ],
        C.violet,
      );
    },
  },
  history: {
    draw: (c) => {
      c.rect(3, 3, 10, 10, C.parchment);
      c.rect(2, 2, 12, 2, C.parchDk);
      c.rect(2, 12, 12, 2, C.parchDk);
      for (let y = 5; y < 12; y += 2) c.rect(5, y, y === 11 ? 4 : 6, 1, C.brown);
    },
  },
  profile: {
    draw: (c) => {
      c.disc(8, 5, 3.3, C.silver);
      c.poly(
        [
          [2.5, 15],
          [2.5, 12.5],
          [5, 9.6],
          [11, 9.6],
          [13.5, 12.5],
          [13.5, 15],
        ],
        C.blue,
      );
    },
  },
  stats: {
    draw: (c) => {
      c.rect(2, 9, 3, 6, C.cyan);
      c.rect(6, 5, 3, 10, C.blue);
      c.rect(10, 2, 3, 13, C.violet);
    },
  },
  map: {
    draw: (c) => {
      c.rect(1, 3, 4, 11, C.parchment);
      c.rect(5, 2, 5, 11, C.goldLt);
      c.rect(10, 3, 5, 11, C.parchment);
      c.set(3, 10, C.red);
      c.set(5, 9, C.red);
      c.set(7, 8, C.red);
      c.set(9, 7, C.red);
      c.rect(11, 5, 1, 1, C.red);
      c.rect(12, 6, 1, 1, C.red);
      c.rect(13, 5, 1, 1, C.red);
      c.rect(11, 7, 1, 1, C.red);
      c.rect(13, 7, 1, 1, C.red);
    },
  },
  lock: {
    draw: (c) => {
      c.ring(8, 6, 2, 3.6, C.silver);
      c.rect(3, 7, 10, 8, C.gold);
      c.rect(7, 9, 2, 3, C.brown);
    },
  },
  trash: {
    draw: (c) => {
      c.rect(3, 4, 10, 2, C.silver);
      c.rect(6, 2, 4, 2, C.silver);
      c.rect(4, 6, 8, 9, C.grey);
      c.rect(6, 7, 1, 7, C.dgrey);
      c.rect(9, 7, 1, 7, C.dgrey);
    },
  },
  refresh: {
    draw: (c) => {
      c.ring(8, 8, 3.4, 5.6, C.cyan);
      c.rect(9, 1, 7, 6, CLEAR);
      c.poly(
        [
          [8, 0.6],
          [13.4, 3.6],
          [8, 6.6],
        ],
        C.cyan,
      );
    },
  },
  send: {
    draw: (c) => {
      c.poly(
        [
          [1, 7],
          [15, 1],
          [9, 15],
          [7.2, 9],
        ],
        C.cyan,
      );
      c.poly(
        [
          [7.2, 9],
          [15, 1],
          [9, 15],
        ],
        C.blue,
      );
    },
  },
  eye: {
    draw: (c) => {
      c.poly(
        [
          [0.6, 8],
          [4, 4],
          [12, 4],
          [15.4, 8],
          [12, 12],
          [4, 12],
        ],
        C.white,
      );
      c.disc(8, 8, 3, C.blue);
      c.disc(8, 8, 1.4, C.k);
      c.set(7, 6, C.cyanLt);
    },
  },
  sound: {
    draw: (c) => {
      c.rect(2, 6, 3, 4, C.silver);
      c.poly(
        [
          [5, 6],
          [9, 2],
          [9, 14],
          [5, 10],
        ],
        C.silver,
      );
      c.rect(11, 5, 1, 6, C.cyan);
      c.rect(13, 3, 1, 10, C.cyan);
    },
  },
  palette: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.parchment);
      clearDisc(c, 11.2, 11.2, 2);
      c.disc(5, 6, 1.3, C.red);
      c.disc(8.5, 4.5, 1.3, C.cyan);
      c.disc(11.6, 6.6, 1.3, C.violet);
      c.disc(5, 10, 1.3, C.green);
    },
  },
  // ------------------------------------------------------------- status
  info: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.blue);
      c.rect(7, 3, 2, 2, C.white);
      c.rect(7, 6, 2, 7, C.white);
    },
  },
  success: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.green);
      thick(c, 3, 8, 6, 11, C.white);
      thick(c, 6, 11, 11, 5, C.white);
    },
  },
  warning: {
    draw: (c) => {
      c.poly(
        [
          [8, 0.8],
          [15.4, 14.4],
          [0.6, 14.4],
        ],
        C.gold,
      );
      c.rect(7, 5, 2, 5, C.k);
      c.rect(7, 11, 2, 2, C.k);
    },
  },
  error: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.red);
      for (let i = 0; i < 6; i++) {
        c.rect(4 + i, 4 + i, 2, 2, C.white);
        c.rect(10 - i, 4 + i, 2, 2, C.white);
      }
    },
  },
  // ------------------------------------------------------------- currencies
  currency_credits: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.cyan);
      c.ring(8, 8, 5.2, 6.6, C.blue);
      c.ring(8, 8, 1.8, 3.6, C.white);
      c.rect(9, 6, 3, 4, C.cyan);
    },
  },
  currency_premium: {
    draw: (c) => {
      c.poly(
        [
          [8, 1.2],
          [14.6, 6],
          [8, 14.8],
          [1.4, 6],
        ],
        C.violet,
      );
      c.poly(
        [
          [8, 1.2],
          [14.6, 6],
          [1.4, 6],
        ],
        C.violetLt,
      );
      c.poly(
        [
          [5, 6],
          [8, 1.2],
          [11, 6],
        ],
        C.white,
      );
    },
  },
  currency_ancient: {
    draw: (c) => {
      c.poly(
        [
          [8, 0.8],
          [14.4, 4.5],
          [14.4, 11.5],
          [8, 15.2],
          [1.6, 11.5],
          [1.6, 4.5],
        ],
        C.gold,
      );
      c.poly(
        [
          [8, 4],
          [11.5, 11],
          [4.5, 11],
        ],
        C.bronze,
      );
      c.disc(8, 8.8, 1.1, C.goldLt);
    },
  },
  currency_dimension: {
    draw: (c) => {
      c.disc(8, 8, 6.6, C.teal);
      c.ring(8, 8, 3.4, 4.8, C.cyanLt);
      c.disc(8, 8, 2.2, C.violet);
    },
  },
  currency_event: {
    draw: (c) => {
      c.poly(
        [
          [8, 0.6],
          [10, 5.6],
          [15.4, 6],
          [11.2, 9.4],
          [12.6, 14.8],
          [8, 11.8],
          [3.4, 14.8],
          [4.8, 9.4],
          [0.6, 6],
          [6, 5.6],
        ],
        C.pink,
      );
      c.disc(8, 8, 1.8, C.pinkLt);
    },
  },
  // ------------------------------------------------------------- brand
  logo: {
    draw: (c) => {
      c.ring(8, 8, 5.2, 7.4, C.cyan);
      for (let y = 8; y < 16; y++) for (let x = 0; x < 16; x++) if (c.alpha(x, y)) c.set(x, y, C.violet);
      c.disc(8, 8, 5.2, C.navy);
      // portal core: a faceted crystal diamond (matches the brand mark's gem)
      c.poly(
        [
          [8, 3.5],
          [12.5, 8],
          [8, 12.5],
          [3.5, 8],
        ],
        C.blue,
      );
      c.poly(
        [
          [8, 3.5],
          [12.5, 8],
          [8, 8],
        ],
        C.cyanLt,
      );
      c.poly(
        [
          [8, 3.5],
          [8, 8],
          [3.5, 8],
        ],
        C.cyan,
      );
      c.rect(7, 6, 1, 1, C.white);
    },
    bevel: false,
  },
};

// Rarity gems: rarity_0 .. rarity_5
RARITY_HEX.forEach((h, i) => {
  ICONS[`rarity_${i}`] = {
    draw: (c) => {
      const base = hex(h);
      c.poly(
        [
          [8, 2],
          [13.6, 8],
          [8, 14],
          [2.4, 8],
        ],
        base,
      );
      c.poly(
        [
          [8, 2],
          [13.6, 8],
          [2.4, 8],
        ],
        lighten(base, 0.35),
      );
    },
  };
});

/** Renders an icon at 16x16 with the shared finishing pipeline. */
export function renderIcon(name: string): Canvas {
  const def = ICONS[name];
  if (!def) throw new Error(`unknown icon ${name}`);
  const c = new Canvas(16, 16);
  def.draw(c);
  if (def.bevel !== false) c.bevel(0.25, 0.28);
  if (def.outline !== false) c.outline(C.k);
  return c;
}

/**
 * Glyph sheet layout (font/glyph_E1.png): code point U+E1RC -> row R, column C.
 * Keep in sync with src/ui/glyphs.ts.
 */
export const GLYPHS: Record<string, number> = {
  currency_credits: 0xe100,
  currency_premium: 0xe101,
  currency_ancient: 0xe102,
  currency_dimension: 0xe103,
  currency_event: 0xe104,
  rarity_0: 0xe110,
  rarity_1: 0xe111,
  rarity_2: 0xe112,
  rarity_3: 0xe113,
  rarity_4: 0xe114,
  rarity_5: 0xe115,
  notifications: 0xe120,
  success: 0xe121,
  warning: 0xe122,
  error: 0xe123,
  info: 0xe124,
  lock: 0xe125,
  portal: 0xe126,
  dimensions: 0xe127,
  shipping: 0xe128,
  corporation: 0xe129,
  research: 0xe12a,
  auction: 0xe12b,
  stats: 0xe12c,
  profile: 0xe12d,
  wallet: 0xe12e,
  market: 0xe12f,
  trading: 0xe130,
  items: 0xe131,
  history: 0xe132,
  settings: 0xe133,
  discovery: 0xe134,
  transport: 0xe135,
  logo: 0xe136,
  send: 0xe137,
};
