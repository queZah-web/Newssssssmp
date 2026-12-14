/**
 * DIMENSIONAL TRADER - build pipeline.
 *
 *   npm run build          full build: art -> ui -> lang -> bundle -> validate -> package (.mcaddon)
 *   npm run bundle         script bundle only (fast iteration)
 *
 * Output:
 *   packs/BP/scripts/main.js                  bundled script (gitignored)
 *   dist/DimensionalTrader_BP/                assembled behavior pack
 *   dist/DimensionalTrader_RP/                assembled resource pack
 *   dist/DimensionalTrader-v<version>.mcaddon installable add-on (double-click / open with Minecraft)
 */
import { build } from "esbuild";
import { zipSync, type Zippable } from "fflate";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateArt } from "./art/generate.ts";
import { generateLang } from "./lang.ts";
import { generateUI } from "./ui/generate.ts";
import { runLint } from "./lint/run.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKS = join(ROOT, "packs");
const DIST = join(ROOT, "dist");
const args = new Set(process.argv.slice(2));

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string };
const VERSION = pkg.version;
const VERSION_ARRAY = VERSION.split(".").map((n) => Number.parseInt(n, 10));

function step(label: string): void {
  console.log(`\n\u25B8 ${label}`);
}

async function bundle(): Promise<void> {
  step("Bundling scripts (esbuild)");
  const out = join(PACKS, "BP", "scripts", "main.js");
  const result = await build({
    entryPoints: [join(ROOT, "src", "main.ts")],
    outfile: out,
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    external: ["@minecraft/server", "@minecraft/server-ui", "@minecraft/common"],
    minify: false,
    sourcemap: false,
    legalComments: "none",
    logLevel: "warning",
    metafile: true,
    define: {
      __DT_VERSION__: JSON.stringify(VERSION),
      __DT_BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    },
    banner: {
      js: `// DIMENSIONAL TRADER v${VERSION} - generated bundle. Source: src/ (TypeScript). Do not edit by hand.`,
    },
  });
  const bytes = statSync(out).size;
  const modules = Object.keys(result.metafile?.inputs ?? {}).length;
  console.log(`  ${relative(ROOT, out)}  ${(bytes / 1024).toFixed(1)} KiB from ${modules} modules`);
}

/** Verifies manifests point at each other and carry the package version. */
function checkManifests(): void {
  step("Checking manifests");
  const bp = JSON.parse(readFileSync(join(PACKS, "BP", "manifest.json"), "utf8"));
  const rp = JSON.parse(readFileSync(join(PACKS, "RP", "manifest.json"), "utf8"));
  const same = (a: number[]) => a.join(".") === VERSION_ARRAY.join(".");
  const problems: string[] = [];
  if (!same(bp.header.version)) problems.push(`BP header.version ${bp.header.version} != ${VERSION}`);
  if (!same(rp.header.version)) problems.push(`RP header.version ${rp.header.version} != ${VERSION}`);
  const bpDepOnRp = bp.dependencies.find((d: { uuid?: string }) => d.uuid === rp.header.uuid);
  const rpDepOnBp = rp.dependencies.find((d: { uuid?: string }) => d.uuid === bp.header.uuid);
  if (!bpDepOnRp) problems.push("BP does not depend on RP");
  if (!rpDepOnBp) problems.push("RP does not depend on BP");
  if (bpDepOnRp && !same(bpDepOnRp.version)) problems.push("BP -> RP dependency version mismatch");
  if (rpDepOnBp && !same(rpDepOnBp.version)) problems.push("RP -> BP dependency version mismatch");
  for (const m of [...bp.modules, ...rp.modules]) {
    if (!same(m.version)) problems.push(`module ${m.uuid} version ${m.version} != ${VERSION}`);
  }
  if (problems.length) {
    throw new Error("Manifest problems:\n  - " + problems.join("\n  - "));
  }
  console.log(`  OK  (v${VERSION}, BP <-> RP linked)`);
}

function collect(dir: string, base = dir, into: Zippable = {}, prefix = ""): Zippable {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      collect(full, base, into, prefix);
    } else {
      const rel = prefix + relative(base, full).split("\\").join("/");
      into[rel] = [new Uint8Array(readFileSync(full)), { level: 9 }];
    }
  }
  return into;
}

function packageAddon(): void {
  step("Packaging .mcpack / .mcaddon");
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  const bpOut = join(DIST, "DimensionalTrader_BP");
  const rpOut = join(DIST, "DimensionalTrader_RP");
  cpSync(join(PACKS, "BP"), bpOut, { recursive: true });
  cpSync(join(PACKS, "RP"), rpOut, { recursive: true });

  const bpZip = zipSync(collect(bpOut));
  const rpZip = zipSync(collect(rpOut));
  writeFileSync(join(DIST, `DimensionalTrader_BP-v${VERSION}.mcpack`), bpZip);
  writeFileSync(join(DIST, `DimensionalTrader_RP-v${VERSION}.mcpack`), rpZip);

  const addon: Zippable = {};
  collect(bpOut, bpOut, addon, "DimensionalTrader_BP/");
  collect(rpOut, rpOut, addon, "DimensionalTrader_RP/");
  const addonPath = join(DIST, `DimensionalTrader-v${VERSION}.mcaddon`);
  writeFileSync(addonPath, zipSync(addon));
  console.log(`  ${relative(ROOT, addonPath)}  ${(statSync(addonPath).size / 1024).toFixed(1)} KiB`);
}

async function main(): Promise<void> {
  const started = Date.now();
  if (args.has("--bundle-only")) {
    await bundle();
    return;
  }
  if (!args.has("--skip-art")) {
    step("Generating art (textures, glyphs, icons)");
    const n = generateArt(join(PACKS, "RP"), join(PACKS, "BP"));
    console.log(`  ${n} images written`);
  }
  step("Generating JSON UI (forms skin, HUD)");
  const uiFiles = generateUI(join(PACKS, "RP"));
  console.log(`  ${uiFiles.length} files -> packs/RP/ui`);
  step("Generating language files");
  const keys = generateLang(join(PACKS, "RP", "texts"));
  console.log(`  ${keys} keys -> packs/RP/texts/en_US.lang`);
  checkManifests();
  await bundle();
  step("Validating packs (JSON, UI references, textures, lang keys)");
  const report = runLint(ROOT);
  for (const w of report.warnings) console.log(`  warn: ${w}`);
  if (report.errors.length) {
    for (const e of report.errors) console.error(`  ERROR: ${e}`);
    throw new Error(`Lint failed with ${report.errors.length} error(s)`);
  }
  console.log(`  OK  (${report.checked} files checked, ${report.warnings.length} warnings)`);
  if (!existsSync(join(PACKS, "BP", "scripts", "main.js"))) throw new Error("bundle missing");
  packageAddon();
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
