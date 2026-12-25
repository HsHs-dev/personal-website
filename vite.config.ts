import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { aboutRoom } from './scripts/about.ts'
import { recordOfTheHouse } from './scripts/record.ts'
import { pictures as sizedPictures } from './scripts/pictures.ts'

/**
 * The Garden's drawings, by name: every picture in public/garden/covers (a note's header, named like
 * the note) and public/garden/images (pictures inside notes), as `virtual:garden-files`. Listed when the
 * site is built, so adding a drawing needs no other change. (Those with "--" in their name came from the back
 * office: the note itself says which is its own.)
 */
function gardenFiles(): Plugin {
  const id = 'virtual:garden-files'
  const pictures = /\.(png|jpe?g|webp|avif|gif|svg)$/i
  const list = (folder: string) => {
    const path = fileURLToPath(new URL('./public/garden/' + folder, import.meta.url))
    return existsSync(path) ? readdirSync(path).filter((name) => pictures.test(name) && !name.includes('--')).sort() : []
  }
  return {
    name: 'garden-files',
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load(resolved) {
      if (resolved !== '\0' + id) return
      const covers = Object.fromEntries(list('covers').map((name) => [name.replace(pictures, ''), '/garden/covers/' + name]))
      // A note's own link preview, drawn whole (1200x630), if there is one: public/garden/previews/<note>.png.
      const previews = Object.fromEntries(list('previews').filter((name) => /\.(png|jpe?g)$/i.test(name)).map((name) => [name.replace(pictures, ''), '/garden/previews/' + name]))
      return 'export default ' + JSON.stringify({ covers, images: list('images'), previews })
    },
    configureServer(server) {
      // A drawing added while the site runs locally shows on the next reload.
      server.watcher.add(fileURLToPath(new URL('./public/garden', import.meta.url)))
      server.watcher.on('all', (_, file) => {
        if (!/[\\/]public[\\/]garden[\\/]/.test(file)) return
        const module = server.moduleGraph.getModuleById('\0' + id)
        if (module) server.moduleGraph.invalidateModule(module)
      })
    },
  }
}

/** Where the simple site's code is, for the lines in index.html that ask for it (built: scripts/render-routes.mjs). */
const simpleSite = (): Plugin => ({
  name: 'simple-site',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace('__SIMPLE__', '<script type="module" src="/src/simple/main.tsx"><\\/script>'),
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), gardenFiles(), aboutRoom(), sizedPictures(), recordOfTheHouse(), simpleSite()],
  // The guest book’s API runs in Cloudflare’s local runtime alongside (see the README)
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8788', changeOrigin: false } } },
  build: {
    // Read by scripts/render-routes.mjs: each prerendered page links its own page's CSS and code.
    manifest: true,
    rollupOptions: {
      input: [fileURLToPath(new URL('./index.html', import.meta.url)), fileURLToPath(new URL('./src/simple/main.tsx', import.meta.url))],
    },
  },
})
