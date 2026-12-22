import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,copyFile,mkdir,rm,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,dirname,join,sep} from 'node:path';
import {spawnSync} from 'node:child_process';

test('package gate rejects stale textures, generation sources, missing assets and extra public files',async()=>{
    const base=resolve(tmpdir());
    const fixture=await mkdtemp(join(base,'aurea-assets-gate-'));
    assert.ok(fixture.startsWith(base+sep));
    const graph=JSON.parse(await readFile('docs/landing-build-graph.json'));
    const paths=new Set(['docs/landing-build-graph.json',...Object.keys(graph.inputHashes),...Object.keys(graph.outputHashes)]);
    try{
        for(const path of paths){
            if(path.startsWith('node_modules/'))continue;
            const destination=resolve(fixture,path);assert.ok(destination.startsWith(fixture+sep));
            await mkdir(dirname(destination),{recursive:true});await copyFile(path,destination);
        }
        const check=()=>spawnSync(process.execPath,['scripts/audit-assets.mjs'],{cwd:fixture,encoding:'utf8',windowsHide:true});
        assert.equal(check().status,0,'Unmodified package must pass');
        const texture='Biblioteca.Web/wwwroot/assets/home/institutional/silver/head.webp';
        const file=resolve(fixture,texture),bytes=await readFile(file);
        await writeFile(file,Buffer.concat([bytes,Buffer.from('stale')]));
        let result=check();assert.equal(result.status,1);assert.match(result.stderr,/Stale build: .*head\.webp/);
        await writeFile(file,bytes);
        const recipe=resolve(fixture,'scripts/build-editorial-pages.mjs'),source=await readFile(recipe);
        await writeFile(recipe,Buffer.concat([source,Buffer.from('\n// changed recipe\n')]));
        result=check();assert.equal(result.status,1);assert.match(result.stderr,/Stale build: scripts\/build-editorial-pages\.mjs/);
        await writeFile(recipe,source);
        await unlink(file);result=check();assert.equal(result.status,1);assert.match(result.stderr,/Missing .*head\.webp/);
        await writeFile(file,bytes);
        const orphan=resolve(fixture,'Biblioteca.Web/wwwroot/js/home/scene-ABANDONED.js');
        await writeFile(orphan,'// synthetic abandoned bundle');
        result=check();assert.equal(result.status,1);assert.match(result.stderr,/Orphan bundle: scene-ABANDONED\.js/);
        await unlink(orphan);assert.equal(check().status,0,'Restored fixture must pass');
    }finally{
        assert.ok(fixture.startsWith(base+sep+'aurea-assets-gate-'));
        await rm(fixture,{recursive:true,force:true});
    }
});
