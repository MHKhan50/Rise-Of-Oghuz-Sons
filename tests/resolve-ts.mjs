export async function resolve(specifier, context, next) {
  if (specifier.startsWith(".") && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    for (const ext of [".ts", "/index.ts"]) {
      try {
        return await next(specifier + ext, context);
      } catch {}
    }
  }
  return next(specifier, context);
}
