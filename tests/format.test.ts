import assert from "node:assert/strict";
import { test } from "node:test";
import { ago, compact, duration, groupDigits, signed } from "../src/core/format.ts";
import { ellipsize, sanitizeInput } from "../src/core/text.ts";
import { ALL_MARKERS, buttonPrefix, containsReserved, KIND, MARK, TEMPLATE, titlePrefix } from "../src/ui/protocol.ts";

test("number formatting", () => {
  assert.equal(groupDigits(0), "0");
  assert.equal(groupDigits(1234567), "1,234,567");
  assert.equal(groupDigits(-1000), "-1,000");
  assert.equal(compact(9999), "9,999");
  assert.equal(compact(12_400), "12.4K");
  assert.equal(compact(1_500_000), "1.5M");
  assert.equal(compact(250_000_000_000), "250B");
  assert.equal(signed(1200), "+1,200");
  assert.equal(signed(-5), "-5");
});

test("time formatting", () => {
  assert.equal(ago(0, 10_000), "now");
  assert.equal(ago(0, 5 * 60_000), "5m");
  assert.equal(ago(0, 3 * 3_600_000), "3h");
  assert.equal(duration(65_000), "1m 05s");
  assert.equal(duration(3_900_000), "1h 05m");
});

test("player input cannot inject formatting or protocol markers", () => {
  assert.equal(sanitizeInput("  §v§1Hack§r me \n now  ", 20), "Hack me now");
  assert.equal(containsReserved(sanitizeInput("§§vv§1", 10)), false);
  assert.equal(ellipsize("§bHello World", 5), "§bHello…");
});

test("protocol prefixes", () => {
  assert.equal(titlePrefix(TEMPLATE.LIST), `${MARK}§0§2§r`);
  assert.equal(buttonPrefix(KIND.CARD, { rarity: 4, disabled: true }), "§v§3§v§g§4§v§j§r");
  // markers must be unique and never contain one another accidentally
  const set = new Set(ALL_MARKERS);
  assert.equal(set.size, ALL_MARKERS.length);
  for (const k of Object.values(KIND)) {
    for (const other of Object.values(KIND)) if (k !== other) assert.equal(other.includes(k), false);
  }
});
