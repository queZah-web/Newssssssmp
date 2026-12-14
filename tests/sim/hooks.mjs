/**
 * Node module hooks for the headless simulator: redirects the Minecraft
 * script modules (which only ship type declarations on npm) to the mocks in
 * this folder, so the real add-on sources run unmodified under Node.
 */
const MAP = {
  "@minecraft/server": "./mc-server.ts",
  "@minecraft/server-ui": "./mc-server-ui.ts",
};

export async function resolve(specifier, context, next) {
  const target = MAP[specifier];
  if (target) return { url: new URL(target, import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
