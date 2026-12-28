import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { inspectModule, inspectWasm, selectExports, declarations, packWasm, releaseCheck, compareAbi } from '../src/index.js';

// Generic core Wasm fixtures, not compiled Blood. The start function traps if
// instantiated: successful metadata inspection demonstrates no start execution.
const u32 = n => {
  const out = [];
  do { const b = n % 128; n = Math.floor(n / 128); out.push(b | (n ? 128 : 0)); } while (n);
  return out;
};
const vec = xs => [...u32(xs.length), ...xs.flat()];
const name = s => { const b = Array.from(new TextEncoder().encode(s)); return [...u32(b.length), ...b]; };
const section = (id, bytes) => [id, ...u32(bytes.length), ...bytes];
const type = (params, results) => [0x60, ...vec(params.map(p => [p])), ...vec(results.map(r => [r]))];
const imp = (module, field, kind, payload) => [...name(module), ...name(field), kind, ...payload];
const exp = (field, kind, index) => [...name(field), kind, ...u32(index)];
const binary = sections => Uint8Array.from([0,97,115,109,1,0,0,0,...sections.flat()]);
function fixture(field = 'callback', memoryMin = 1) {
  return binary([
    section(1, vec([type([0x7f],[0x7f]),type([],[])])),
    section(2, vec([
      imp('env',field,0,[0]), imp('env','table',1,[0x70,1,1,2]),
      imp('env','memory',2,[1,memoryMin,3]), imp('env','flag',3,[0x7f,1])
    ])),
    section(3, vec([[0],[1]])),
    section(7, vec([exp('host-reexport',0,0),exp('local',0,1)])),
    section(8,[2]),
    section(10,vec([[4,0,0x20,0,0x0b],[3,0,0,0x0b]]))
  ]);
}

test('imported function indices, re-exports and non-function import descriptors; start never runs', () => {
  const bytes = fixture();
  const info = inspectModule(bytes);
  assert.deepEqual(info.imports, [
    { module:'env', name:'callback', kind:'function', params:['i32'], results:['i32'] },
    { module:'env', name:'table', kind:'table', element:'funcref', min:1, max:2 },
    { module:'env', name:'memory', kind:'memory', min:1, max:3, shared:false },
    { module:'env', name:'flag', kind:'global', type:'i32', mutable:true }
  ]);
  assert.deepEqual(info.exports, [
    { name:'host-reexport', params:['i32'], results:['i32'] },
    { name:'local', params:['i32'], results:['i32'] }
  ]);
  assert.deepEqual(inspectWasm(bytes),info.exports);
  assert.throws(() => selectExports(bytes,['local']),/import-free/);
  assert.throws(() => inspectModule(bytes.slice(0,-1)),WebAssembly.CompileError);
});

test('raw reference, SIMD and multi-value signatures are not coerced to JS scalar bindings', () => {
  const bytes = binary([
    section(1,vec([type([0x6f,0x7b],[0x7f,0x70])])),
    section(2,vec([imp('host','run',0,[0])])),
    section(7,vec([exp('run',0,0)]))
  ]);
  const r = inspectModule(bytes);
  assert.deepEqual(r.exports,[{name:'run',params:['externref','v128'],results:['i32','funcref']}]);
  assert.throws(() => declarations(r.exports),/scalar/);
});

test('host requirements compare conservatively and independent of import order', () => {
  const a = inspectModule(fixture()), b = inspectModule(fixture('other',2));
  assert.equal(compareAbi(a,{...a,imports:[...a.imports].reverse()}).compatible,true);
  const c = compareAbi(a,b);
  assert.equal(c.compatible,false);
  assert.deepEqual(c.imports.added,[{module:'env',name:'other'}]);
  assert.deepEqual(c.imports.removed,[{module:'env',name:'callback'}]);
  assert.deepEqual(c.imports.changed,[{module:'env',name:'memory'}]);
  assert.equal(compareAbi(a,{...a,imports:a.imports.slice(1)}).compatible,true);
  assert.equal(compareAbi({exports:a.exports},a).compatible,false);
  assert.equal(compareAbi(a,{...a,imports:[...a.imports,a.imports[0]]}).compatible,false);
});

test('release opt-in, baseline drift, missing exports, size gate and generated package rejection', async () => {
  const root = await mkdtemp(join(tmpdir(),'bk-imports-'));
  try {
    const wasm = join(root,'module.wasm'), license = join(root,'LICENSE');
    await writeFile(wasm,fixture());
    await writeFile(license,'Test fixture');
    await writeFile(join(root,'index.d.ts'),'export {};');
    // If npm executes lifecycle hooks the test must fail.
    await writeFile(join(root,'package.json'),JSON.stringify({
      name:'host-wasm-fixture',version:'1.0.0',types:'index.d.ts',
      files:['module.wasm','index.d.ts','LICENSE'],scripts:{prepack:'node -e "process.exit(99)"'}
    }));
    const cfg={directory:root,wasm:'module.wasm',exports:'all',maxWasmBytes:1000,maxPackageBytes:10000};
    await assert.rejects(releaseCheck(cfg),/allowImports/);
    await assert.rejects(releaseCheck({...cfg,allowImports:'true'}),/boolean/);
    await assert.rejects(releaseCheck({...cfg,allowImports:true,exports:['missing']}),/Missing function export/);
    await assert.rejects(releaseCheck({...cfg,allowImports:true,bindings:{local:{params:['i32'],result:'i32'}}}),/inspection-only/);
    const report=await releaseCheck({...cfg,allowImports:true});
    assert.equal(report.passed,true);
    assert.equal(report.exports.length,2);
    assert.equal(report.imports.length,4);
    assert.match(report.importsSha256,/^[a-f0-9]{64}$/);
    const baseline=join(root,'baseline.json');
    await writeFile(baseline,JSON.stringify(report));
    const same=await releaseCheck({...cfg,allowImports:true,baseline});
    assert.equal(same.compatibility.compatible,true);
    await writeFile(wasm,fixture('other',2));
    const changed=await releaseCheck({...cfg,allowImports:true,baseline});
    assert.equal(changed.passed,false);
    assert.equal(changed.abiSha256,report.abiSha256);
    assert.notEqual(changed.importsSha256,report.importsSha256);
    assert.ok(changed.errors.includes('Host import requirements changed'));
    assert.equal((await releaseCheck({...cfg,allowImports:true,maxWasmBytes:1})).passed,false);
    await assert.rejects(packWasm({wasm,out:join(root,'out'),name:'host-wasm-test',exports:['local'],licenseFile:license,compilerVersion:'0.0.23'}),/import-free/);
    const cli = new URL('../src/cli.js',import.meta.url);
    const result=JSON.parse(execFileSync(process.execPath,[cli.pathname,'inspect','--details',wasm],{encoding:'utf8'}));
    assert.equal(result.imports[0].name,'other');
  } finally { await rm(root,{recursive:true,force:true}); }
});

test('tag descriptors and shared-memory requirements preserve exact metadata', () => {
  const bytes = binary([
    section(1,vec([type([0x7f],[])])),
    section(2,vec([imp('env','exception',4,[0,0]),imp('env','shared',2,[3,1,2])]))
  ]);
  const r=inspectModule(bytes);
  assert.deepEqual(r.imports,[
    {module:'env',name:'exception',kind:'tag',params:['i32'],results:[]},
    {module:'env',name:'shared',kind:'memory',min:1,max:2,shared:true}
  ]);
  const next=structuredClone(r);
  next.imports[0].params=['i64'];
  assert.equal(compareAbi(r,next).compatible,false);
  assert.throws(()=>compareAbi(r,{exports:[],imports:null}),/imports array/);
});


test('recognise standard COPYING license filename in npm package', async () => {
  const root=await mkdtemp(join(tmpdir(),'bk-copying-'));
  try {
    await writeFile(join(root,'module.wasm'),fixture());
    await writeFile(join(root,'COPYING'),'Test fixture license');
    await writeFile(join(root,'index.d.ts'),'export {};');
    await writeFile(join(root,'package.json'),JSON.stringify({name:'copying-fixture',version:'1.0.0',types:'index.d.ts',files:['module.wasm','index.d.ts','COPYING']}));
    const cfg={directory:root,wasm:'module.wasm',exports:'all',allowImports:true,maxWasmBytes:1000,maxPackageBytes:10000};
    const r=await releaseCheck(cfg);
    assert.equal(r.passed,true);
  } finally { await rm(root,{recursive:true,force:true}); }
});
