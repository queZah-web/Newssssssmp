declare const __DT_VERSION__: string;
declare const __DT_BUILD_TIME__: string;

/** Add-on version, injected by tools/build.ts ("dev" when run unbundled, e.g. in tests). */
export const VERSION: string = typeof __DT_VERSION__ === "string" ? __DT_VERSION__ : "dev";

/** ISO build timestamp, injected by tools/build.ts. */
export const BUILD_TIME: string = typeof __DT_BUILD_TIME__ === "string" ? __DT_BUILD_TIME__ : "";
