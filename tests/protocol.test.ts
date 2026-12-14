import assert from "node:assert/strict";
import { test } from "node:test";
import { GLYPHS } from "../tools/art/icons.ts";
import { stripTsComments } from "../tools/lint/jsonc.ts";
import { GLYPH_CODES } from "../src/ui/glyphs.ts";
import {
  ALL_MARKERS,
  buttonPrefix,
  FLAG,
  HUD,
  hudPrefix,
  KIND,
  type Kind,
  MARK,
  RARITY,
  type RarityIndex,
  TEMPLATE,
  titlePrefix,
  TONE,
  toastPrefix,
} from "../src/ui/protocol.ts";

/**
 * The JSON UI skin decides layouts with substring tests on these markers,
 * so a marker that accidentally appears inside another string would render
 * the wrong control. These tests prove every combination is unambiguous.
 */
const VALID_CODES = new Set("0123456789abcdefghijmnpqstuvklor".split(""));

test("markers are made of valid, invisible formatting codes", () => {
  for (const m of ALL_MARKERS) {
    assert.equal(m.length % 2, 0, m);
    for (let i = 0; i < m.length; i += 2) {
      assert.equal(m[i], "§", `${JSON.stringify(m)} at ${i}`);
      assert.ok(VALID_CODES.has(m[i + 1] as string), `${JSON.stringify(m)} uses §${m[i + 1]}`);
    }
  }
});

test("button prefixes never contain another kind, flag or rarity by accident", () => {
  const kinds = Object.values(KIND) as Kind[];
  const flagSets = [{}, { disabled: true }, { selected: true }, { accent: true }, { disabled: true, selected: true, accent: true }];
  for (const kind of kinds) {
    for (const flags of flagSets) {
      for (const rarity of [undefined, 0, 1, 2, 3, 4, 5] as Array<RarityIndex | undefined>) {
        const s = buttonPrefix(kind, { ...flags, ...(rarity !== undefined && { rarity }) });
        for (const other of kinds) assert.equal(s.includes(other), other === kind, `${kind} vs ${other}`);
        assert.equal(s.includes(FLAG.DISABLED), "disabled" in flags);
        assert.equal(s.includes(FLAG.SELECTED), "selected" in flags);
        assert.equal(s.includes(FLAG.ACCENT), "accent" in flags);
        RARITY.forEach((r, i) => assert.equal(s.includes(r), rarity === i, `rarity ${i} in ${JSON.stringify(s)}`));
        // a button can never look like a HUD or toast string
        assert.ok(!s.includes(MARK) && !s.includes(HUD.DATA) && !s.includes(HUD.TOAST));
      }
    }
  }
});

test("titles select exactly one template and tone", () => {
  const templates = Object.values(TEMPLATE);
  const tones = Object.values(TONE);
  for (const template of templates) {
    for (const tone of [undefined, ...tones]) {
      const s = titlePrefix(template, tone);
      for (const other of templates) assert.equal(s.includes(MARK + other), other === template);
      for (const other of tones) assert.equal(s.includes(other), other === tone);
      assert.ok(!s.includes(HUD.DATA) && !s.includes(HUD.TOAST), "a form title is never a HUD message");
    }
  }
});

test("HUD strings: data vs toast, position and visibility", () => {
  for (const pos of [0, 1] as const) {
    for (const parity of [false, true]) {
      for (const hidden of [false, true]) {
        const s = hudPrefix(pos, parity, hidden);
        assert.ok(s.includes(MARK + HUD.DATA), "the HUD data control matches MARK + DATA");
        assert.equal(s.includes(HUD.POS_LEFT), pos === 0);
        assert.equal(s.includes(HUD.POS_RIGHT), pos === 1);
        assert.equal(s.includes(HUD.OFF), hidden);
        assert.ok(!s.includes(HUD.TOAST));
      }
    }
  }
  for (const tone of Object.values(TONE)) {
    const s = toastPrefix(tone);
    assert.ok(s.startsWith(MARK + HUD.TOAST));
    assert.ok(!s.includes(HUD.DATA), "a toast never overwrites the wallet chip data");
  }
});

test("inline glyphs match the generated font", () => {
  assert.deepEqual(
    Object.keys(GLYPH_CODES).sort(),
    Object.keys(GLYPHS).sort(),
    "every glyph in the font has a script constant and vice versa",
  );
  for (const [name, code] of Object.entries(GLYPH_CODES)) assert.equal(code, GLYPHS[name], name);
});

test("lint comment stripper keeps strings and line numbers", () => {
  const src = 'const a = "// not a comment"; // comment t("x")\n/* block\n t("y") */ const b = `/* tpl */`;\n';
  const out = stripTsComments(src);
  assert.ok(out.includes('"// not a comment"'));
  assert.ok(out.includes("`/* tpl */`"));
  assert.ok(!out.includes('t("x")') && !out.includes('t("y")'));
  assert.equal(out.split("\n").length, src.split("\n").length);
});
