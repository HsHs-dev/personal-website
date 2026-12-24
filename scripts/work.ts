import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Plugin } from 'vite';

/**
 * The Work room's pictures, as `virtual:work-pictures`: how large each one is, so a page keeps its place while they
 * load, and its recording, if it has one (the same name and "-moving"). Measured when the site is built, so a
 * picture is only ever put in its folder: public/work/<project>/.
 */
export type WorkPicture = { width: number; height: number; moving?: string };
const root = 'public/work';
export async function workPictures(): Promise<Record<string, WorkPicture>> {
  const out: Record<string, WorkPicture> = {};
  if (!existsSync(root)) return out;
  for (const folder of readdirSync(root, { withFileTypes: true })) if (folder.isDirectory()) {
    const names = readdirSync(join(root, folder.name)).filter((name) => /\.(webp|png|jpe?g|gif)$/.test(name)).sort();
    for (const name of names) if (!/-moving\.\w+$/.test(name)) {
      const { width, height } = await sharp(join(root, folder.name, name)).metadata(), moving = names.find((other) => other.replace(/\.\w+$/, '') === name.replace(/\.\w+$/, '') + '-moving');
      out[`/work/${folder.name}/${name}`] = { width, height, ...(moving && { moving: `/work/${folder.name}/${moving}` }) };
    }
  }
  return out;
}
export function workRoom(): Plugin {
  const id = 'virtual:work-pictures';
  return {
    name: 'work-pictures',
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load: async (resolved) => (resolved === '\0' + id ? 'export default ' + JSON.stringify(await workPictures()) : undefined),
    configureServer(server) {
      server.watcher.on('all', (_, file) => {
        if (!/[\\/]public[\\/]work[\\/]/.test(file)) return;
        const module = server.moduleGraph.getModuleById('\0' + id);
        if (module) server.moduleGraph.invalidateModule(module);
      });
    },
  };
}
