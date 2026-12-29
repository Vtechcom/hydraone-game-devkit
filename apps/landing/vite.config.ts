import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { atlasJson, renderAtlas } from './src/render/atlas.ts';
import { ATLAS_DIR, renderLicenses, renderPage, SITEMAP_PATHS } from './src/render/page.ts';
import { renderSocial } from './src/render/social.ts';
import { SITE_URL } from './src/site.ts';

const entry = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Fills the HTML stubs at build time, so the page is complete without JavaScript. */
const pages = (): Plugin => ({
  name: 'landing-pages',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, ctx) => {
      if (ctx.filename === entry('index.html')) return renderPage('en');
      if (ctx.filename === entry('vi/index.html')) return renderPage('vi');
      if (ctx.filename === entry('gameplay-atlas/index.html')) return renderAtlas('en');
      if (ctx.filename === entry('vi/gameplay-atlas/index.html')) return renderAtlas('vi');
      if (ctx.filename === entry('licenses/index.html')) return renderLicenses('en');
      if (ctx.filename === entry('vi/licenses/index.html')) return renderLicenses('vi');
      // Only the dev server serves these, to capture the social images.
      if (ctx.filename === entry('design/social-en.html')) return renderSocial('en');
      if (ctx.filename === entry('design/social-vi.html')) return renderSocial('vi');
      return html;
    },
  },
  generateBundle() {
    const robots = ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_URL}/sitemap.xml`];
    const urls = SITEMAP_PATHS.map((path) => `<url><loc>${SITE_URL}${path}</loc></url>`);
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`,
    });
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    this.emitFile({ type: 'asset', fileName: `${ATLAS_DIR}mechanics.json`, source: atlasJson() });
  },
});

export default defineConfig({
  // Relative URLs, so that the build also works at another address or path.
  base: './',
  plugins: [pages()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    rolldownOptions: {
      input: {
        en: entry('index.html'),
        vi: entry('vi/index.html'),
        enAtlas: entry('gameplay-atlas/index.html'),
        viAtlas: entry('vi/gameplay-atlas/index.html'),
        enLicenses: entry('licenses/index.html'),
        viLicenses: entry('vi/licenses/index.html'),
      },
    },
  },
});
