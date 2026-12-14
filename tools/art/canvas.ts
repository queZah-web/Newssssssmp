import { encodePNG } from "./png.ts";

export type RGBA = readonly [number, number, number, number];

export function hex(s: string, alpha = 1): RGBA {
  const h = s.replace("#", "");
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
    Math.round(alpha * 255),
  ];
}

export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
    Math.round(a[3] + (b[3] - a[3]) * t),
  ];
}

export function withAlpha(c: RGBA, alpha: number): RGBA {
  return [c[0], c[1], c[2], Math.round(alpha * 255)];
}

export function lighten(c: RGBA, t: number): RGBA {
  return mix(c, [255, 255, 255, c[3]], t);
}

export function darken(c: RGBA, t: number): RGBA {
  return mix(c, [0, 0, 0, c[3]], t);
}

export const CLEAR: RGBA = [0, 0, 0, 0];

/** Simple RGBA raster with the drawing primitives the art pipeline needs. */
export class Canvas {
  readonly data: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint8Array(w * h * 4);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): RGBA {
    if (!this.inside(x, y)) return CLEAR;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    return [d[i] as number, d[i + 1] as number, d[i + 2] as number, d[i + 3] as number];
  }

  alpha(x: number, y: number): number {
    if (!this.inside(x, y)) return 0;
    return this.data[(y * this.w + x) * 4 + 3] as number;
  }

  set(x: number, y: number, c: RGBA): void {
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c[3];
  }

  /** Source-over alpha compositing. */
  blend(x: number, y: number, c: RGBA): void {
    if (!this.inside(x, y) || c[3] === 0) return;
    const dst = this.get(x, y);
    const sa = c[3] / 255;
    const da = dst[3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    const ch = (s: number, d: number) => Math.round((s * sa + d * da * (1 - sa)) / oa);
    this.set(x, y, [ch(c[0], dst[0]), ch(c[1], dst[1]), ch(c[2], dst[2]), Math.round(oa * 255)]);
  }

  fill(c: RGBA): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, c);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: RGBA, blend = false): this {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) blend ? this.blend(xx, yy, c) : this.set(xx, yy, c);
    return this;
  }

  strokeRect(x: number, y: number, w: number, h: number, c: RGBA, blend = false): this {
    for (let xx = x; xx < x + w; xx++) {
      blend ? this.blend(xx, y, c) : this.set(xx, y, c);
      blend ? this.blend(xx, y + h - 1, c) : this.set(xx, y + h - 1, c);
    }
    for (let yy = y + 1; yy < y + h - 1; yy++) {
      blend ? this.blend(x, yy, c) : this.set(x, yy, c);
      blend ? this.blend(x + w - 1, yy, c) : this.set(x + w - 1, yy, c);
    }
    return this;
  }

  /** Vertical gradient fill. */
  gradient(x: number, y: number, w: number, h: number, top: RGBA, bottom: RGBA): this {
    for (let yy = 0; yy < h; yy++) {
      const c = mix(top, bottom, h <= 1 ? 0 : yy / (h - 1));
      for (let xx = 0; xx < w; xx++) this.set(x + xx, y + yy, c);
    }
    return this;
  }

  /** Clears pixels outside a rounded rectangle with the given corner radius (in px). */
  roundCorners(r: number): this {
    if (r <= 0) return this;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        // corner circles are centred at (r, r) etc. in continuous coordinates -> symmetric corners
        const cx = x < r ? r : x >= this.w - r ? this.w - r : x + 0.5;
        const cy = y < r ? r : y >= this.h - r ? this.h - r : y + 0.5;
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) this.set(x, y, CLEAR);
      }
    }
    return this;
  }

  disc(cx: number, cy: number, r: number, c: RGBA, blend = false): this {
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) blend ? this.blend(x, y, c) : this.set(x, y, c);
      }
    return this;
  }

  ring(cx: number, cy: number, r0: number, r1: number, c: RGBA, blend = false): this {
    for (let y = Math.floor(cy - r1 - 1); y <= Math.ceil(cy + r1 + 1); y++)
      for (let x = Math.floor(cx - r1 - 1); x <= Math.ceil(cx + r1 + 1); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const d = dx * dx + dy * dy;
        if (d <= r1 * r1 && d >= r0 * r0) blend ? this.blend(x, y, c) : this.set(x, y, c);
      }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGBA): this {
    let dx = Math.abs(x1 - x0);
    let dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y += sy;
      }
    }
    dx = 0;
    return this;
  }

  /** Scanline polygon fill (points in pixel-center coordinates). */
  poly(points: Array<[number, number]>, c: RGBA): this {
    const ys = points.map((p) => p[1]);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      const sy = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i] as [number, number];
        const b = points[(i + 1) % points.length] as [number, number];
        if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) {
          xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.ceil((xs[i] as number) - 0.5); x <= Math.floor((xs[i + 1] as number) - 0.5); x++) this.set(x, y, c);
      }
    }
    return this;
  }

  /** Bevel: lighten pixels on the top/left edge of shapes, darken bottom/right. */
  bevel(light = 0.28, dark = 0.3): this {
    const src = this.clone();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = src.get(x, y);
        if (c[3] === 0) continue;
        const top = src.alpha(x, y - 1) === 0 || src.alpha(x - 1, y) === 0;
        const bottom = src.alpha(x, y + 1) === 0 || src.alpha(x + 1, y) === 0;
        if (top && !bottom) this.set(x, y, lighten(c, light));
        else if (bottom && !top) this.set(x, y, darken(c, dark));
      }
    return this;
  }

  /** Draws a 1px outline around every opaque region (4-neighbourhood). */
  outline(c: RGBA): this {
    const src = this.clone();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src.alpha(x, y) !== 0) continue;
        if (src.alpha(x - 1, y) || src.alpha(x + 1, y) || src.alpha(x, y - 1) || src.alpha(x, y + 1)) this.set(x, y, c);
      }
    return this;
  }

  /** Soft drop shadow under opaque pixels. */
  shadow(dx: number, dy: number, c: RGBA): this {
    const src = this.clone();
    const out = new Canvas(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (src.alpha(x - dx, y - dy) > 0) out.set(x, y, c);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.blend(x, y, src.get(x, y));
    this.data.set(out.data);
    return this;
  }

  clone(): Canvas {
    const c = new Canvas(this.w, this.h);
    c.data.set(this.data);
    return c;
  }

  /** Nearest-neighbour scaled copy. */
  scaled(factor: number): Canvas {
    const out = new Canvas(this.w * factor, this.h * factor);
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) out.set(x, y, this.get(Math.floor(x / factor), Math.floor(y / factor)));
    return out;
  }

  /** Box-filter downscale (for supersampled, anti-aliased art). */
  downsample(factor: number): Canvas {
    const out = new Canvas(Math.floor(this.w / factor), Math.floor(this.h / factor));
    const n = factor * factor;
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let yy = 0; yy < factor; yy++)
          for (let xx = 0; xx < factor; xx++) {
            const c = this.get(x * factor + xx, y * factor + yy);
            r += c[0] * c[3];
            g += c[1] * c[3];
            b += c[2] * c[3];
            a += c[3];
          }
        out.set(x, y, a ? [Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round(a / n)] : CLEAR);
      }
    return out;
  }

  draw(src: Canvas, dx: number, dy: number, blend = true): this {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c[3] === 0) continue;
        blend ? this.blend(dx + x, dy + y, c) : this.set(dx + x, dy + y, c);
      }
    return this;
  }

  png(): Buffer {
    return encodePNG(this.w, this.h, this.data);
  }
}
