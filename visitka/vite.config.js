import { resolve } from 'node:path';
import { cpSync, existsSync } from 'node:fs';
import { defineConfig } from 'vite';
import { shell, PAGES } from './shell.js';

const at = (p) => resolve(import.meta.dirname, p);
export default defineConfig({
  base: './', // относительные пути: сайт работает в любой папке
  build: { rolldownOptions: { input: PAGES.map(([file]) => at(file)) }, chunkSizeWarningLimit: 1200 },
  plugins: [
    { name: 'shell', transformIndexHtml: { order: 'pre', handler: (html, { filename }) => shell(html, filename.split(/[\\/]/).pop()) } },
    { name: 'salon', closeBundle() { if (existsSync(at('../salon'))) cpSync(at('../salon'), at('dist/salon'), { recursive: true }); } },
  ],
});
