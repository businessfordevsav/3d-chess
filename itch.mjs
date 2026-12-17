// Builds dist/3d-chess-itch.zip: the game without its server, for an itch.io HTML5 upload. Computer and
// pass-and-play work offline; the menu points to the real site for online play. Run: npm run itch
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = import.meta.dirname, OUT = join(ROOT, 'dist', 'itch'), SITE = 'https://tridimensionalchess.io';
rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
// itch.io serves the game from a subfolder, so the site-root paths become relative
const html = readFileSync(join(ROOT, 'index.html'), 'utf8').replaceAll('__APP_URL__', SITE)
  .replace(/(["'])\/(vendor|models|fonts|icon\.svg|apple-touch-icon\.png|site\.webmanifest)/g, '$1./$2')
  .replaceAll('<a href="/', `<a target="_blank" rel="noopener" href="${SITE}/`); // site pages open on the real site, outside itch's frame
writeFileSync(join(OUT, 'index.html'), html);
for (const f of ['vendor', 'models', 'fonts', 'icon.svg', 'apple-touch-icon.png', 'site.webmanifest', 'icon-192.png', 'icon-512.png'])
  cpSync(join(ROOT, f), join(OUT, f), { recursive: true });
execFileSync('zip', ['-qr', '../3d-chess-itch.zip', '.'], { cwd: OUT });
console.log('built dist/3d-chess-itch.zip');
