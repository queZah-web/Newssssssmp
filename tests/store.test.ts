import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoryKV } from "../src/data/kv.ts";
import { CHUNK_SIZE, type DocType, DocumentStore, NS } from "../src/data/store.ts";

interface Note {
  _v: number;
  text: string;
  extra?: string;
}
const NoteType: DocType<Note> = { ns: "note", version: 1, create: () => ({ _v: 1, text: "" }) };

test("create, update, flush, reload", () => {
  const kv = new MemoryKV();
  const a = new DocumentStore(kv);
  assert.equal(a.peek(NoteType, "x").text, "");
  assert.equal(kv.map.size, 0, "peek alone must not write");
  a.update(NoteType, "x", (d) => {
    d.text = "hello";
  });
  assert.equal(a.flush(), 1);
  assert.equal(kv.get(`${NS}note:x`), 'J{"_v":1,"text":"hello"}');
  const b = new DocumentStore(kv);
  assert.equal(b.peek(NoteType, "x").text, "hello");
});

test("large documents are chunked with checksum and shrink cleanly", () => {
  const kv = new MemoryKV();
  const s = new DocumentStore(kv);
  const big = "é".repeat(CHUNK_SIZE * 2 + 17);
  s.update(NoteType, "big", (d) => {
    d.text = big;
  });
  s.flush();
  const head = kv.get(`${NS}note:big`) as string;
  assert.match(head, /^C3:[0-9a-f]{8}$/);
  for (let i = 0; i < 3; i++) {
    const part = kv.get(`${NS}note:big#${i}`) as string;
    assert.ok(part.length <= CHUNK_SIZE);
    assert.ok(Buffer.byteLength(part, "utf8") <= 32_767, "chunk must fit the dynamic property byte limit");
  }
  assert.equal(new DocumentStore(kv).peek(NoteType, "big").text, big);

  s.update(NoteType, "big", (d) => {
    d.text = "small";
  });
  s.flush();
  assert.equal(kv.get(`${NS}note:big#0`), undefined, "stale chunks removed");
  assert.equal(new DocumentStore(kv).peek(NoteType, "big").text, "small");
});

test("corrupted chunk is quarantined and replaced by a fresh document", () => {
  const kv = new MemoryKV();
  const s = new DocumentStore(kv);
  s.update(NoteType, "c", (d) => {
    d.text = "x".repeat(CHUNK_SIZE + 5);
  });
  s.flush();
  kv.set(`${NS}note:c#1`, "tampered");
  const fresh = new DocumentStore(kv);
  assert.equal(fresh.peek(NoteType, "c").text, "");
  assert.equal(fresh.stats().quarantined, 1);
  assert.ok(kv.keys().some((k) => k.startsWith(`${NS}bad:note:c:`)));
});

test("older documents migrate, newer documents are read-only", () => {
  const kv = new MemoryKV();
  kv.set(`${NS}note:old`, 'J{"_v":0,"txt":"legacy"}');
  kv.set(`${NS}note:new`, 'J{"_v":9,"text":"future"}');
  const V2: DocType<Note> = {
    ns: "note",
    version: 2,
    create: () => ({ _v: 2, text: "" }),
    migrate: (d) => ({ _v: 2, text: String(d.txt ?? "") }),
  };
  const s = new DocumentStore(kv);
  assert.equal(s.peek(V2, "old").text, "legacy");
  assert.equal(s.flush(), 1, "migrated document is persisted");
  assert.equal(s.peek(V2, "new").text, "future");
  assert.throws(() => s.update(V2, "new", () => undefined), /newer add-on version/);
});

test("ids are validated and listed", () => {
  const s = new DocumentStore(new MemoryKV());
  assert.throws(() => s.peek(NoteType, "bad id!"), /invalid document id/);
  s.update(NoteType, "-123", () => undefined);
  s.update(NoteType, "abc", () => undefined);
  s.flush();
  assert.deepEqual(s.ids(NoteType).sort(), ["-123", "abc"]);
});
