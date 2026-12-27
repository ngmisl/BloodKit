import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectWasm,packWasm,selectExports } from '../src/index.js';
// Hand-encoded generic Wasm fixture, NOT compiled Blood. Tests packaging independently.
const fixture=Uint8Array.from([0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11]);
test('parse exact scalar signature',()=>assert.deepEqual(inspectWasm(fixture),[{name:'add',params:['i32','i32'],results:['i32']}]));
test('reject corrupt input and unsupported exports',()=>{assert.throws(()=>inspectWasm(fixture.slice(0,-1)),WebAssembly.CompileError);assert.throws(()=>selectExports(fixture,['missing']));assert.throws(()=>selectExports(fixture,['add','add']));assert.throws(()=>selectExports(fixture,['__proto__']));});
test('package, type generation, actual execution and no overwrite',async()=>{const root=await mkdtemp(join(tmpdir(),'bk-test-'));try{const wasm=join(root,'x.wasm'),out=join(root,'pkg'),licenseFile=join(root,'LICENSE');await writeFile(wasm,fixture);await writeFile(licenseFile,'test fixture');const config={wasm,out,name:'test-bloodkit',exports:['add'],licenseFile,compilerVersion:'0.0.23'};const result=await packWasm(config);assert.equal(result.bytes,fixture.length);assert.match(await readFile(join(out,'index.d.ts'),'utf8'),/"add"\(arg0: number, arg1: number\): number/);const {instantiate}=await import(pathToFileURL(join(out,'node.js')).href);const api=await instantiate();assert.equal(api.add(20,22),42);assert.equal((await instantiate()).add(-10,8),-2);assert.ok(Object.isFrozen(api));await assert.rejects(packWasm(config),{code:'EEXIST'});await assert.rejects(packWasm({...config,name:'../bad',out:join(root,'bad')}));}finally{await rm(root,{recursive:true,force:true});}});

test('generated package tarball installs and imports in a clean npm consumer',async()=>{
  const {execFileSync}=await import('node:child_process');
  const root=await mkdtemp(join(tmpdir(),'bk-install-'));
  try {
    const wasm=join(root,'fixture.wasm'),out=join(root,'package'),licenseFile=join(root,'LICENSE');
    await writeFile(wasm,fixture);await writeFile(licenseFile,'Test fixture only');
    await packWasm({wasm,out,name:'test-bloodkit',exports:['add'],licenseFile,compilerVersion:'0.0.23'});
    const npm=process.platform==='win32'?'npm.cmd':'npm';
    const run=(args,cwd)=>execFileSync(npm,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']});
    const result=JSON.parse(run(['pack','--json','--ignore-scripts'],out))[0];
    const consumer=join(root,'consumer');const {mkdir}=await import('node:fs/promises');await mkdir(consumer);
    await writeFile(join(consumer,'package.json'),JSON.stringify({name:'consumer',private:true,type:'module'}));
    run(['install','--offline','--ignore-scripts','--no-audit','--no-fund',join(out,result.filename)],consumer);
    await writeFile(join(consumer,'index.js'),"import {instantiate} from 'test-bloodkit';\nconst api=await instantiate(); if(api.add(21,21)!==42)process.exit(1);\n");
    execFileSync(process.execPath,['index.js'],{cwd:consumer});
  } finally {await rm(root,{recursive:true,force:true});}
});
