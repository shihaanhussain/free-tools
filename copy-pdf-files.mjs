// Copies the files pdf.js needs to read scans and old fonts. Runs by itself before dev and build.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
const from = 'node_modules/pdfjs-dist/', to = 'public/pdf/';
mkdirSync(to, { recursive: true });
for (const f of readdirSync(from + 'wasm')) if (!/quickjs/i.test(f)) cpSync(from + 'wasm/' + f, to + f);
cpSync(from + 'standard_fonts', to + 'fonts', { recursive: true });
cpSync(from + 'cmaps', to + 'cmaps', { recursive: true });
