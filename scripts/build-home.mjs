import {buildBook} from './build-book.mjs';
import { build } from 'esbuild';
import {createHash} from 'node:crypto';
import {readdir,unlink,copyFile,readFile} from 'node:fs/promises';
// Compile the enhancement fragment from the canonical Razor, rather than a second template.
// This also upgrades already-running MVC markup without restarting the application.
const view = await readFile('Biblioteca.Web/Views/Home/Index.cshtml', 'utf8');
const hero = view.slice(view.indexOf('<section id="inicio"'),view.indexOf('<section id="categorias"'));
if (!hero) throw new Error('A seção Hero não foi encontrada no Razor.');
await buildBook(view);
const bookVersion=createHash('sha256').update(await readFile('Biblioteca.Web/wwwroot/assets/home/institutional/aurea-ophelia.glb.bin')).digest('hex').slice(0,12);
const heroMarkup = hero.replaceAll('~/', '/').replaceAll('asp-controller="Catalogo" asp-action="Index"', 'href="/Catalogo"');
const result=await build({
  define: {__HERO_MARKUP__: JSON.stringify(heroMarkup),__BOOK_VERSION__:JSON.stringify(bookVersion)},
  entryPoints: ['Biblioteca.Web/Frontend/home.js'],
  outdir: 'Biblioteca.Web/wwwroot/js/home',
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: ['es2022'],
  legalComments: 'linked',
  metafile: true
});
const expected=new Set(Object.keys(result.metafile.outputs).map(p=>p.split('/').at(-1)));
// Remove only obsolete hashed bundles produced by this build in its own fixed output folder.
for(const name of await readdir('Biblioteca.Web/wwwroot/js/home')) {
  if(/^(?:scene|categories)-[A-Z0-9]+\.js(?:\.LEGAL\.txt)?$/.test(name)&&!expected.has(name))
    await unlink(`Biblioteca.Web/wwwroot/js/home/${name}`);
}
await copyFile('node_modules/three/LICENSE','Biblioteca.Web/wwwroot/js/home/THREE-LICENSE.txt');
