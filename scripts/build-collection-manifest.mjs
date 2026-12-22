// Provenance and original covers belong to artwork-sources; browsers need render data.
import {readFile,writeFile} from 'node:fs/promises';
const source=JSON.parse(await readFile('artwork-sources/acervo/editions.json'));
const obras=source.obras.map(({id,titulo,autor,genero,genero_slug,isbn,encadernacao,texturas,metadados_renderizacao})=>({
    id,titulo,autor,genero,genero_slug,isbn,encadernacao,
    texturas:Object.fromEntries(Object.entries(texturas).filter(([key])=>key.endsWith('_webp'))),
    metadados_renderizacao
}));
await writeFile('Biblioteca.Web/wwwroot/assets/home/acervo/manifest.json',JSON.stringify({total_obras:obras.length,obras},null,2)+'\n');
