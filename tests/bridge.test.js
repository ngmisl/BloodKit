import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectWasm,packWasm,selectExports,verifyPackage,compareAbi,releaseCheck } from '../src/index.js';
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


test('ABI gate and package verification detect changes',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bk-abi-'));
  try{
    const wasm=join(root,'a.wasm'),out=join(root,'pkg'),licenseFile=join(root,'LICENSE');await writeFile(wasm,fixture);await writeFile(licenseFile,'test fixture');
    const config={wasm,out,name:'test-bloodkit',exports:['add'],licenseFile,compilerVersion:'0.0.23'};
    await assert.rejects(packWasm({...config,bindings:{add:{params:['bytes'],result:'i32'}}}),/allocator/);
    const manifest=await packWasm({...config,bindings:{add:{params:['u32','u32'],result:'u32'}}});
    assert.deepEqual(await verifyPackage(out),manifest);
    const {instantiate}=await import(pathToFileURL(join(out,'node.js')).href);const api=await instantiate();
    assert.equal(api.add(0xffffffff,1),0);assert.throws(()=>api.add(-1,1),RangeError);
    const loader=join(out,'node.js'),original=await readFile(loader,'utf8');
    await writeFile(loader,original+'// altered');
    await assert.rejects(verifyPackage(out),/loader mismatch/);
    await writeFile(loader,original);
    const changed=structuredClone(manifest);changed.exports[0].api.params[0]='i32';
    assert.deepEqual(compareAbi(manifest,changed),{compatible:false,removed:[],changed:['add'],added:[]});
    assert.equal(compareAbi(manifest,{exports:[...manifest.exports,{name:'new',params:[],results:[]}]}).compatible,true);
    await writeFile(join(out,'index.d.ts'),'changed');await assert.rejects(verifyPackage(out),/declarations/);
    await writeFile(join(out,'module.wasm'),fixture.slice(0,-1));await assert.rejects(verifyPackage(out),/hash/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('borrowed slice adapter refreshes memory, encodes UTF-8 and frees after a trap',async()=>{
  const {createApi}=await import('../src/runtime.js');
  // Mock allocator contract only; separate real Blood example is compiled by CI.
  const memory=new WebAssembly.Memory({initial:1});let next=16;const freed=[];
  const e={memory,blood_alloc(n){memory.grow(1);const p=next;next+=n;return p;},blood_free(p,n){freed.push([p,n]);},sum(p,n){return new Uint8Array(memory.buffer,p,n).reduce((a,b)=>a+b,0);},fail(){throw Error('test trap');}};
  const api=createApi({exports:e},[{name:'sum',api:{params:['utf8'],result:'u32',explicit:true}},{name:'fail',api:{params:['bytes'],result:'void',explicit:true}}]);
  assert.equal(api.sum('é'),364);assert.equal(api.sum(''),0);assert.equal(freed.length,1);assert.throws(()=>api.fail(new Uint8Array([1,2])),/test trap/);assert.equal(freed.length,2);
});


test('packer-neutral release passport checks published files and ABI budgets',async()=>{
  const root=await mkdtemp(join(tmpdir(),'bk-release-'));
  try{
    await writeFile(join(root,'module.wasm'),fixture);await writeFile(join(root,'LICENSE'),'fixture license');await writeFile(join(root,'index.d.ts'),'export declare function add(a:number,b:number):number;');
    const pkg=join(root,'package.json');await writeFile(pkg,JSON.stringify({name:'foreign-packer-fixture',version:'1.0.0',types:'index.d.ts',files:['module.wasm','index.d.ts','LICENSE']}));
    const config={directory:root,wasm:'module.wasm',exports:['add'],maxWasmBytes:100,maxPackageBytes:10000};
    const report=await releaseCheck(config);assert.ok(report.passed);assert.equal(report.wasm.bytes,fixture.length);
    const baseline=join(root,'baseline.json');await writeFile(baseline,JSON.stringify(report));
    assert.ok((await releaseCheck({...config,baseline})).passed);
    assert.ok(!(await releaseCheck({...config,maxWasmBytes:1})).passed);
    await writeFile(pkg,JSON.stringify({name:'foreign-packer-fixture',version:'1.0.0',types:'index.d.ts',files:['index.d.ts','LICENSE']}));
    assert.ok((await releaseCheck(config)).errors.includes('Wasm is missing from npm tarball'));
  }finally{await rm(root,{recursive:true,force:true});}
});
