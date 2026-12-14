import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLEAR, Canvas, hex, mix, type RGBA, withAlpha } from "./canvas.ts";
import { GLYPHS, ICONS, renderIcon } from "./icons.ts";
import { C, TOKENS } from "./palette.ts";
import { uiTextures } from "./ui-textures.ts";

/**
 * Generates every image asset of the add-on into the pack folders:
 *   RP/textures/dt/icons/*.png      32x32 system icons
 *   RP/textures/dt/ui/*.png(+json)  9-slice UI textures
 *   RP/textures/dt/items/*.png      item textures
 *   RP/font/glyph_E1.png            inline glyph sheet (U+E100..U+E1FF)
 *   RP/pack_icon.png, BP/pack_icon.png
 * Returns the number of images written.
 */
export function generateArt(rpDir: string, bpDir: string, previewPath?: string): number {
  let count = 0;
  const write = (path: string, canvas: Canvas) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, canvas.png());
    count++;
  };

  // 1) icons (16x16 art -> 32x32 texture)
  const iconNames = Object.keys(ICONS).sort();
  const rendered = new Map<string, Canvas>();
  for (const name of iconNames) {
    const icon = renderIcon(name);
    rendered.set(name, icon);
    write(join(rpDir, "textures", "dt", "icons", `${name}.png`), icon.scaled(2));
  }

  // 2) glyph sheet
  const sheet = new Canvas(256, 256);
  for (const [name, code] of Object.entries(GLYPHS)) {
    const icon = rendered.get(name);
    if (!icon) throw new Error(`glyph ${name} has no icon`);
    const row = (code >> 4) & 0xf;
    const col = code & 0xf;
    if ((code & 0xff00) !== 0xe100) throw new Error(`glyph ${name} outside page E1`);
    sheet.draw(icon, col * 16, row * 16, false);
  }
  write(join(rpDir, "font", "glyph_E1.png"), sheet);

  // 3) UI textures
  for (const [name, tex] of Object.entries(uiTextures())) {
    const path = join(rpDir, "textures", "dt", "ui", `${name}.png`);
    write(path, tex.canvas);
    if (tex.nineslice !== undefined) {
      writeFileSync(
        path.replace(/\.png$/, ".json"),
        `${JSON.stringify({ nineslice_size: tex.nineslice, base_size: [tex.canvas.w, tex.canvas.h] }, null, 2)}\n`,
      );
    }
  }

  // 4) items (+ item atlas). Short names are referenced by BP items via minecraft:icon.
  const itemTextures: Record<string, { textures: string }> = {};
  const items: Array<[string, Canvas]> = [["multiverse_terminal", terminalItem()]];
  for (const [name, canvas] of items) {
    write(join(rpDir, "textures", "dt", "items", `${name}.png`), canvas);
    itemTextures[`dt_${name}`] = { textures: `textures/dt/items/${name}` };
  }
  writeJson(join(rpDir, "textures", "item_texture.json"), {
    resource_pack_name: "dimensional_trader",
    texture_name: "atlas.items",
    texture_data: itemTextures,
  });

  // 5) brand
  const brand = brandArt();
  write(join(rpDir, "pack_icon.png"), brand.downsample(4));
  write(join(bpDir, "pack_icon.png"), brand.downsample(4));
  write(join(rpDir, "textures", "dt", "ui", "logo_64.png"), brand.downsample(8));

  if (previewPath) writeFileSync(previewPath, preview(rendered).png());
  return count;
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

function terminalItem(): Canvas {
  const c = new Canvas(16, 16);
  c.rect(3, 1, 10, 14, C.navy2);
  c.rect(3, 1, 10, 1, C.grey);
  c.rect(5, 3, 6, 8, C.cyan);
  c.rect(5, 3, 6, 1, C.cyanLt);
  c.rect(6, 5, 3, 1, C.white);
  c.rect(6, 7, 4, 1, C.blue);
  c.rect(6, 9, 2, 1, C.violet);
  c.rect(7, 12, 2, 1, C.cyan);
  c.outline(C.k);
  return c;
}

/** Supersampled 512x512 brand mark: portal ring + isometric cube. */
function brandArt(): Canvas {
  const S = 512;
  const c = new Canvas(S, S);
  const top = hex("#16294A");
  const bottom = hex(TOKENS.bg);
  c.gradient(0, 0, S, S, top, bottom);
  c.roundCorners(72);
  // subtle border
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (c.alpha(x, y) === 0) continue;
      const inner = c.alpha(x - 8, y) && c.alpha(x + 8, y) && c.alpha(x, y - 8) && c.alpha(x, y + 8);
      if (!inner) c.set(x, y, hex(TOKENS.line));
    }
  const cx = S / 2;
  const cy = S / 2;
  // outer glow
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > 150 && d < 215) {
        const t = 1 - Math.abs(d - 182) / 33;
        c.blend(x, y, withAlpha(hex(TOKENS.cyan), 0.18 * t * t));
      }
    }
  // gradient ring (cyan top -> violet bottom)
  const cyan = hex(TOKENS.cyan);
  const violet = hex(TOKENS.epic);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d >= 150 && d <= 190) {
        const t = (y - (cy - 190)) / 380;
        c.set(x, y, mix(cyan, violet, Math.min(1, Math.max(0, t))));
      }
    }
  // inner core
  c.disc(cx, cy, 150, hex("#0B1528"));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - (cy - 30));
      if (d < 140) c.blend(x, y, withAlpha(hex(TOKENS.blue), 0.22 * (1 - d / 140)));
    }
  // isometric cube
  const s = 86;
  const topFace: Array<[number, number]> = [
    [cx, cy - s],
    [cx + s, cy - s / 2],
    [cx, cy],
    [cx - s, cy - s / 2],
  ];
  const leftFace: Array<[number, number]> = [
    [cx - s, cy - s / 2],
    [cx, cy],
    [cx, cy + s],
    [cx - s, cy + s / 2],
  ];
  const rightFace: Array<[number, number]> = [
    [cx, cy],
    [cx + s, cy - s / 2],
    [cx + s, cy + s / 2],
    [cx, cy + s],
  ];
  c.poly(topFace, hex("#A8F0FF"));
  c.poly(leftFace, hex(TOKENS.blue));
  c.poly(rightFace, hex("#0D47B8"));
  // cube edge highlights
  const edge: RGBA = withAlpha(hex("#FFFFFF"), 0.9);
  for (let i = 0; i < 6; i++) {
    c.line(Math.round(cx - s), Math.round(cy - s / 2) + i, Math.round(cx), Math.round(cy) + i, edge);
    c.line(Math.round(cx), Math.round(cy) + i, Math.round(cx + s), Math.round(cy - s / 2) + i, edge);
  }
  // stars
  for (const [x, y, r] of [
    [120, 110, 7],
    [400, 140, 5],
    [380, 400, 6],
    [130, 390, 4],
    [430, 260, 4],
  ] as const)
    c.disc(x, y, r, hex("#FFFFFF"));
  return c;
}

/** Contact sheet for visual review (not shipped). */
function preview(icons: Map<string, Canvas>): Canvas {
  const names = [...icons.keys()];
  const cols = 8;
  const cell = 16 * 6 + 8;
  const rows = Math.ceil(names.length / cols);
  const out = new Canvas(cols * cell, rows * cell).fill(hex("#0B1220"));
  names.forEach((n, i) => {
    const big = (icons.get(n) as Canvas).scaled(6);
    out.draw(big, (i % cols) * cell + 4, Math.floor(i / cols) * cell + 4);
  });
  return out;
}

// CLI: npm run art [-- --preview <file>]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const idx = process.argv.indexOf("--preview");
  const previewPath = idx > 0 ? process.argv[idx + 1] : undefined;
  const n = generateArt(join(root, "packs", "RP"), join(root, "packs", "BP"), previewPath);
  console.log(`${n} images written`);
  void CLEAR;
}
