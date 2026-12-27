import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { createHash } from 'node:crypto';
const types = new Map([[0x7f,'i32'],[0x7e,'i64'],[0x7d,'f32'],[0x7c,'f64']]);
const decoder = new TextDecoder('utf-8',{fatal:true});
function reader(bytes) {
  let i=0;
  const byte=()=>{if(i>=bytes.length)throw Error('Truncated Wasm section');return bytes[i++];};
  const u32=()=>{let n=0;for(let s=0;s<35;s+=7){const b=byte();n+=(b&127)*2**s;if(!(b&128)){if(n>0xffffffff)throw Error('Invalid u32');return n;}}throw Error('Invalid LEB128');};
  const take=n=>{if(n>bytes.length-i)throw Error('Truncated Wasm section');const b=bytes.subarray(i,i+n);i+=n;return b;};
  const vector=fn=>{const n=u32();if(n>bytes.length-i)throw Error('Invalid Wasm vector');return Array.from({length:n},fn);};
  return {byte,u32,take,vector,name:()=>decoder.decode(take(u32())),done:()=>i===bytes.length};
}
/** Read selected scalar exports from a valid, freestanding Wasm binary. No compiler emulation. */
export function inspectWasm(bytes) {
  if(!(bytes instanceof Uint8Array))throw TypeError('Expected Uint8Array');
  const module=new WebAssembly.Module(bytes);
  if(WebAssembly.Module.imports(module).length)throw Error('Only import-free Wasm is supported');
  const r=reader(bytes.subarray(8));let signatures=[],functions=[],exports=[];
  while(!r.done()){
    const id=r.byte(),s=reader(r.take(r.u32()));
    if(id===1)signatures=s.vector(()=>{if(s.byte()!==0x60)throw Error('Only core function types are supported');return {params:s.vector(()=>types.get(s.byte())??'unsupported'),results:s.vector(()=>types.get(s.byte())??'unsupported')};});
    else if(id===3)functions=s.vector(()=>s.u32());
    else if(id===7)exports=s.vector(()=>({name:s.name(),kind:s.byte(),index:s.u32()}));
    else continue;
    if(!s.done())throw Error('Unsupported Wasm section encoding');
  }
  return exports.filter(e=>e.kind===0).map(e=>({name:e.name,...signatures[functions[e.index]]}));
}
const ts=t=>t==='i64'?'bigint':'number';
const safeName=/^[a-zA-Z_$][a-zA-Z0-9_$]*$/;
const pkgName=/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const versionPattern=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export function selectExports(bytes,names){
  if(!Array.isArray(names)||!names.length||new Set(names).size!==names.length)throw Error('Explicit unique export names required');
  const available=inspectWasm(bytes);
  return names.map(name=>{if(typeof name!=='string'||!safeName.test(name)||['__proto__','constructor','prototype','__wasm_call_ctors'].includes(name))throw Error('Unsupported export name: '+name);const e=available.find(x=>x.name===name);if(!e||!e.params||e.results.length>1||[...e.params,...e.results].includes('unsupported'))throw Error('Unsupported scalar export: '+name);return e;});
}
export function declarations(exports){
  return 'export interface BloodExports {\n'+exports.map(e=>`  ${JSON.stringify(e.name)}(${e.params.map((t,i)=>`arg${i}: ${ts(t)}`).join(', ')}): ${e.results.length?ts(e.results[0]):'void'};`).join('\n')+'\n}\nexport declare function instantiate(): Promise<BloodExports>;\n';
}
const init = names => `const names = ${JSON.stringify(names)};\nlet compiled;\nexport async function instantiate() {\n  const module = await (compiled ??= compile().catch(error => { compiled = undefined; throw error; }));\n  const instance = await WebAssembly.instantiate(module, {});\n  instance.exports.__wasm_call_ctors?.();\n  const api = Object.create(null);\n  for (const name of names) api[name] = instance.exports[name];\n  return Object.freeze(api);\n}\n`;
export async function packWasm({wasm,out,name,version='0.1.0',exports,licenseFile,compilerVersion}) {
  if(typeof name!=='string'||!pkgName.test(name)||!versionPattern.test(version))throw Error('Invalid package name/version');
  if(typeof compilerVersion!=='string'||!versionPattern.test(compilerVersion))throw Error('Specify compiler version (recorded, not independently attested)');
  const bytes=await readFile(wasm),license=await readFile(licenseFile,'utf8');if(!license.trim())throw Error('License file is empty');
  const selected=selectExports(bytes,exports);const dir=resolve(out);
  // Fail rather than overwrite a project or an existing output directory.
  await mkdir(dir,{recursive:false});
  try {
    const write=(file,data)=>writeFile(resolve(dir,file),data,{flag:'wx'});
    const meta={name,version,type:'module',license:'SEE LICENSE IN LICENSE',exports:{'.':{types:'./index.d.ts',browser:'./browser.js',node:'./node.js',default:'./browser.js'}},types:'./index.d.ts',files:['module.wasm','node.js','browser.js','index.d.ts','bloodkit.json','LICENSE'],sideEffects:false};
    const manifest={format:1,compilerVersion,source:basename(wasm),sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,exports:selected};
    await Promise.all([write('module.wasm',bytes),write('package.json',JSON.stringify(meta,null,2)+'\n'),write('bloodkit.json',JSON.stringify(manifest,null,2)+'\n'),write('LICENSE',license),write('index.d.ts',declarations(selected)),write('node.js',`import {readFile} from 'node:fs/promises';\nconst compile = async () => WebAssembly.compile(await readFile(new URL('./module.wasm', import.meta.url)));\n`+init(exports)),write('browser.js',`const compile = async () => {\n  const response = await fetch(new URL('./module.wasm', import.meta.url));\n  if (!response.ok) throw Error('Wasm load failed: ' + response.status);\n  return WebAssembly.compile(await response.arrayBuffer());\n};\n`+init(exports))]);
    return manifest;
  } catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}
