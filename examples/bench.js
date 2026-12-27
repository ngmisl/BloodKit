import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
const bytes=await readFile(process.env.BLOODKIT_WASM||'examples/scalar/demo.wasm');
const {instance}=await WebAssembly.instantiate(bytes,{});instance.exports.__wasm_call_ctors?.();
const wasm=instance.exports.bk_sum_range;
const js=n=>{let s=0n;for(let i=0;i<n;i++)s+=BigInt(i);return s;};
const fastJs=n=>BigInt(n)*(BigInt(n)-1n)/2n;
const inputs=Array.from({length:100},(_,i)=>1000+i);
const expected=inputs.map(fastJs);
const candidates={wasm,'JS BigInt loop':js,'JS closed form':fastJs};
for(const fn of Object.values(candidates))for(let i=0;i<inputs.length;i++)assert.equal(fn(inputs[i]),expected[i]);
const samples=Object.fromEntries(Object.keys(candidates).map(k=>[k,[]]));
for(let pass=0;pass<12;pass++)for(const [name,fn] of (pass%2?Object.entries(candidates).reverse():Object.entries(candidates))){const t=performance.now();let checksum=0n;for(let repeat=0;repeat<10;repeat++)for(const n of inputs)checksum+=fn(n);const ms=performance.now()-t;assert.equal(checksum,expected.reduce((a,b)=>a+b,0n)*10n);if(pass>=2)samples[name].push(ms);}
console.log(JSON.stringify({runtime:process.version,platform:process.platform,arch:process.arch,wasmBytes:bytes.length,callsPerSample:1000,method:'alternating order, two warmup passes, 10 measured passes; same exact bigint output; closed-form baseline included',samplesMs:samples,medianMs:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,(v.toSorted((a,b)=>a-b)[4]+v.toSorted((a,b)=>a-b)[5])/2]))},null,2));
