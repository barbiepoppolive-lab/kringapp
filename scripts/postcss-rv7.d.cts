import type { PluginCreator } from 'postcss';
declare const plugin: PluginCreator<void> & { mapColours: (v: string) => string | null; dropRings: (v: string) => string | null; classify: (r: number, g: number, b: number) => 'warm' | 'green' | null };
export = plugin;
