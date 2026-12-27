import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { packWasm, verifyPackage } from '../src/index.js';
const wasm=process.env.BLOODKIT_WASM||'examples/scalar/demo.wasm';
const tmp=await mkdtemp(join(tmpdir(),'bloodkit-demo-'));
try {
  await readFile(wasm);
  const out=join(tmp,'package');
  const info=await packWasm({wasm,out,name:'bloodkit-demo',compilerVersion:'0.0.23',exports:['bk_add','bk_sum_range','bk_byte_sum'],bindings:{bk_byte_sum:{params:['bytes'],result:'u64'}},licenseFile:'examples/scalar/LICENSE'});
  await verifyPackage(out);
  const {instantiate}=await import(pathToFileURL(join(out,'node.js')).href);
  const api=await instantiate();
  assert.equal(api.bk_add(20,22),42);
  assert.equal(api.bk_sum_range(1000),499500n);
  assert.equal(api.bk_byte_sum(new Uint8Array()),0n);
  assert.equal(api.bk_byte_sum(new Uint8Array([0,255,10])),265n);
  const large=new Uint8Array(256*1024).fill(3);
  assert.equal(api.bk_byte_sum(large),786432n);
  console.log('Borrowed byte buffer: 256 KiB sum',api.bk_byte_sum(large).toString());
  console.log('Verified ABI fingerprint:',info.abiSha256);
  console.log('BloodKit packaged and executed supplied Wasm:',info.bytes,'bytes');
  console.log('20 + 22 =',api.bk_add(20,22));
  console.log('sum 0..999 =',api.bk_sum_range(1000).toString());
  console.log('SHA256:',info.sha256,'\nNo network or API keys used by demo.');
} finally {await rm(tmp,{recursive:true,force:true});}
