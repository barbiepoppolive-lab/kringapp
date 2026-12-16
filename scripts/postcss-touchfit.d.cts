// types for the build-time PostCSS plugin (used only by its unit test)
declare const plugin: { (): unknown; postcss: true; fixUnits(v: string): string | null; isWideQuery(p: string): boolean; smallQueryClass(p: string): string | null; TF_W: number[]; TF_H: number[] };
export = plugin;
