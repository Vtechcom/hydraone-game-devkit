import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { renderPage } from './src/render/page.ts';

const entry = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Fills the two HTML stubs at build time, so the page is complete without JavaScript. */
const pages = (): Plugin => ({
  name: 'landing-pages',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, ctx) => {
      if (ctx.filename === entry('index.html')) return renderPage('en');
      if (ctx.filename === entry('vi/index.html')) return renderPage('vi');
      return html;
    },
  },
});

export default defineConfig({
  // Relative URLs: the host and path of the production site are not decided.
  base: './',
  plugins: [pages()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    rolldownOptions: {
      input: { en: entry('index.html'), vi: entry('vi/index.html') },
    },
  },
});
