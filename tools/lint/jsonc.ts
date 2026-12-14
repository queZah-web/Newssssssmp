/**
 * JSON-with-comments reader (vanilla Bedrock files use // and block comments
 * and occasionally trailing commas). String contents are preserved.
 */
export function stripJsonc(src: string): string {
  let out = "";
  let i = 0;
  let inString = false;
  const n = src.length;
  while (i < n) {
    const ch = src[i] as string;
    if (inString) {
      out += ch;
      if (ch === "\\") {
        out += src[i + 1] ?? "";
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (src.startsWith("//", i)) {
      const j = src.indexOf("\n", i);
      i = j < 0 ? n : j;
      continue;
    }
    if (src.startsWith("/*", i)) {
      const j = src.indexOf("*/", i + 2);
      i = j < 0 ? n : j + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

export function parseJsonc<T = unknown>(src: string): T {
  return JSON.parse(stripJsonc(src.replace(/^﻿/, ""))) as T;
}

/**
 * Removes // and /* *\/ comments from TypeScript source while keeping string
 * and template literals intact (so "§v" inside a doc comment, or an example
 * call such as t("key") in a comment, is not mistaken for code).
 */
export function stripTsComments(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const ch = src[i] as string;
    const next = src[i + 1];
    if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) j += src[j] === "\\" ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (ch === "/" && next === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? src.length : end + 2;
      out += src.slice(i, stop).replace(/[^\n]/g, " "); // keep line numbers stable
      i = stop;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}
