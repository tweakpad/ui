/**
 * Match the complete module header. Rolldown emits either a path comment or a region marker.
 * Tag names are no evidence: shared modules list other components' tags in selectors.
 */
export function bundlesModule(source, module) {
  const path = `node_modules/@tweakpad/ui/dist/${module}.js`;
  return source
    .split(/\r?\n/u)
    .some((line) => line === `// ${path}` || line === `//#region ${path}`);
}
