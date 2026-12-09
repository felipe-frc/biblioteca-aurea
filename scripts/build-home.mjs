import { build } from 'esbuild';
import {readdir,unlink,copyFile} from 'node:fs/promises';
const result=await build({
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
  if(/^scene-[A-Z0-9]+\.js(?:\.LEGAL\.txt)?$/.test(name)&&!expected.has(name))
    await unlink(`Biblioteca.Web/wwwroot/js/home/${name}`);
}
await copyFile('node_modules/three/LICENSE','Biblioteca.Web/wwwroot/js/home/THREE-LICENSE.txt');
