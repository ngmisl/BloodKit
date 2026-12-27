import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { packWasm } from '../src/index.js';
const wasm=process.env.BLOODKIT_WASM||'examples/scalar/demo.wasm';
const tmp=await mkdtemp(join(tmpdir(),'bloodkit-demo-'));
try {
  await readFile(wasm);
  const out=join(tmp,'package');
  const info=await packWasm({wasm,out,name:'bloodkit-demo',compilerVersion:'0.0.23',exports:['bk_add','bk_sum_range'],licenseFile:'examples/scalar/LICENSE'});
  const {instantiate}=await import(pathToFileURL(join(out,'node.js')).href);
  const api=await instantiate();
  assert.equal(api.bk_add(20,22),42);
  assert.equal(api.bk_sum_range(1000),499500n);
  console.log('BloodKit packaged and executed supplied Wasm:',info.bytes,'bytes');
  console.log('20 + 22 =',api.bk_add(20,22));
  console.log('sum 0..999 =',api.bk_sum_range(1000).toString());
  console.log('SHA256:',info.sha256,'\nNo network or API keys used by demo.');
} finally {await rm(tmp,{recursive:true,force:true});}
