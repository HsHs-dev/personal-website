import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Plugin } from 'vite';

/**
 * The pictures that pages show, as `virtual:pictures`: how large each one is, so a page keeps its place while they
 * load, and its recording, if it has one (the same name and "-moving"). Measured when the site is built, so a
 * picture is only ever put in its folder: public/work/<project>/, or public/garden/images/<note>/.
 */
export type SizedPicture = { width: number; height: number; moving?: string };
const ROOTS = ['public/work', 'public/garden/images'];
export async function sizedPictures(): Promise<Record<string, SizedPicture>> {
  const out: Record<string, SizedPicture> = {};
  for (const root of ROOTS.filter((path) => existsSync(path))) for (const folder of [root, ...readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => root + '/' + name)]) {
    const names = readdirSync(folder).filter((name) => /\.(webp|png|jpe?g|gif|avif)$/.test(name)).sort(), at = folder.replace('public', '');
    for (const name of names) if (!/-moving\.\w+$/.test(name)) {
      const { width, height } = await sharp(join(folder, name)).metadata(), moving = names.find((other) => other.replace(/\.\w+$/, '') === name.replace(/\.\w+$/, '') + '-moving');
      out[`${at}/${name}`] = { width, height, ...(moving && { moving: `${at}/${moving}` }) };
    }
  }
  return out;
}
export function pictures(): Plugin {
  const id = 'virtual:pictures';
  return {
    name: 'pictures',
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load: async (resolved) => (resolved === '\0' + id ? 'export default ' + JSON.stringify(await sizedPictures()) : undefined),
    configureServer(server) {
      server.watcher.on('all', (_, file) => {
        if (!/[\\/]public[\\/](work|garden)[\\/]/.test(file)) return;
        const module = server.moduleGraph.getModuleById('\0' + id);
        if (module) server.moduleGraph.invalidateModule(module);
      });
    },
  };
}
