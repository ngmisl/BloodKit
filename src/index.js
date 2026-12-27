import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { contracts, abiFingerprint, digest, compareAbi } from './contract.js';
export { compareAbi };
const runtimeSource = await readFile(new URL('./runtime.js',import.meta.url),'utf8');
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
const ts=t=>t==='i64'||t==='u64'?'bigint':t==='bytes'?'Uint8Array':t==='utf8'?'string':t==='void'?'void':'number';
const safeName=/^[a-zA-Z_$][a-zA-Z0-9_$]*$/;
const pkgName=/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const versionPattern=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export function selectExports(bytes,names){
  if(!Array.isArray(names)||!names.length||new Set(names).size!==names.length)throw Error('Explicit unique export names required');
  const available=inspectWasm(bytes);
  return names.map(name=>{if(typeof name!=='string'||!safeName.test(name)||['__proto__','constructor','prototype','__wasm_call_ctors','blood_alloc','blood_free'].includes(name))throw Error('Unsupported export name: '+name);const e=available.find(x=>x.name===name);if(!e||!e.params||e.results.length>1||[...e.params,...e.results].includes('unsupported'))throw Error('Unsupported scalar export: '+name);return e;});
}
export function declarations(exports){
  return 'export interface BloodExports {\n'+exports.map(e=>{const spec=e.api??{params:e.params,result:e.results[0]??'void'};return `${'  '}${JSON.stringify(e.name)}(${spec.params.map((t,i)=>`arg${i}: ${ts(t)}`).join(', ')}): ${ts(spec.result)};`;}).join('\n')+'\n}\nexport declare function instantiate(): Promise<BloodExports>;\n';
}
const init = exports => `import {createApi} from './runtime.js';\nconst contracts = ${JSON.stringify(exports)};\nlet compiled;\nexport async function instantiate() {\n  const module = await (compiled ??= compile().catch(error => { compiled = undefined; throw error; }));\n  const instance = await WebAssembly.instantiate(module, {});\n  return createApi(instance,contracts);\n}\n`;
const nodeLoader = selected => `import {readFile} from 'node:fs/promises';\nconst compile = async () => WebAssembly.compile(await readFile(new URL('./module.wasm', import.meta.url)));\n`+init(selected);
const browserLoader = selected => `const compile = async () => {\n  const response = await fetch(new URL('./module.wasm', import.meta.url));\n  if (!response.ok) throw Error('Wasm load failed: ' + response.status);\n  return WebAssembly.compile(await response.arrayBuffer());\n};\n`+init(selected);
export async function verifyPackage(directory){
  const dir=resolve(directory),manifest=JSON.parse(await readFile(resolve(dir,'bloodkit.json'),'utf8')),bytes=await readFile(resolve(dir,'module.wasm'));
  if(manifest.format!==2||manifest.sha256!==digest(bytes)||manifest.bytes!==bytes.length)throw Error('Wasm hash or manifest mismatch');
  const bindings=Object.fromEntries(manifest.exports.filter(e=>e.api?.explicit).map(e=>[e.name,{params:e.api.params,result:e.api.result}]));
  const selected=contracts(selectExports(bytes,manifest.exports.map(e=>e.name)),bindings,inspectWasm(bytes),WebAssembly.Module.exports(new WebAssembly.Module(bytes)));
  if(abiFingerprint(selected)!==manifest.abiSha256||abiFingerprint(manifest.exports)!==manifest.abiSha256)throw Error('ABI mismatch');
  if(await readFile(resolve(dir,'index.d.ts'),'utf8')!==declarations(selected))throw Error('Type declarations mismatch');
  const expectedFiles = {
    'node.js': nodeLoader(selected),
    'browser.js': browserLoader(selected),
    'runtime.js': runtimeSource
  };
  for (const [file, expected] of Object.entries(expectedFiles)) {
    if (await readFile(resolve(dir, file), 'utf8') !== expected) {
      throw Error('Generated loader mismatch: ' + file);
    }
  }
  return manifest;
}
export async function packWasm({wasm,out,name,version='0.1.0',exports,licenseFile,compilerVersion,bindings={}}) {
  if(typeof name!=='string'||!pkgName.test(name)||!versionPattern.test(version))throw Error('Invalid package name/version');
  if(typeof compilerVersion!=='string'||!versionPattern.test(compilerVersion))throw Error('Specify compiler version (recorded, not independently attested)');
  const bytes=await readFile(wasm),license=await readFile(licenseFile,'utf8');if(!license.trim())throw Error('License file is empty');
  const selected=contracts(selectExports(bytes,exports),bindings,inspectWasm(bytes),WebAssembly.Module.exports(new WebAssembly.Module(bytes)));const dir=resolve(out);
  // Fail rather than overwrite a project or an existing output directory.
  await mkdir(dir,{recursive:false});
  try {
    const write=(file,data)=>writeFile(resolve(dir,file),data,{flag:'wx'});
    const meta={name,version,type:'module',license:'SEE LICENSE IN LICENSE',exports:{'.':{types:'./index.d.ts',browser:'./browser.js',node:'./node.js',default:'./browser.js'}},types:'./index.d.ts',files:['module.wasm','node.js','browser.js','index.d.ts','bloodkit.json','LICENSE','runtime.js'],sideEffects:false};
    const manifest={format:2,compilerVersion,source:basename(wasm),sha256:digest(bytes),abiSha256:abiFingerprint(selected),bytes:bytes.length,exports:selected};
    await Promise.all([write('module.wasm',bytes),write('package.json',JSON.stringify(meta,null,2)+'\n'),write('bloodkit.json',JSON.stringify(manifest,null,2)+'\n'),write('LICENSE',license),write('index.d.ts',declarations(selected)),write('runtime.js',runtimeSource),write('node.js',nodeLoader(selected)),write('browser.js',browserLoader(selected))]);
    return manifest;
  } catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}

/** Invoke the developer's existing official compiler; never install or replace it. */
export async function buildPackage({project,entry,...options}) {
  const {execFile}=await import('node:child_process'),{promisify}=await import('node:util');
  const {mkdtemp}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
  if(typeof project!=='string'||typeof entry!=='string'||!/^([A-Za-z_][\w]*\.)+[A-Za-z_][\w]*$/.test(entry))throw Error('Supply project path and dotted Blood entry');
  const directory=resolve(project),work=await mkdtemp(join(tmpdir(),'bloodkit-build-'));
  const args={cwd:directory,env:{...process.env,BLOOD_TOOLCHAIN_AUTO:'0'},timeout:300000,maxBuffer:4*1024*1024};
  const run=promisify(execFile);
  try{
    const result=await run('blood',['--version'],args);
    const version=(result.stdout+'\n'+result.stderr).match(/\bblood\s+(\d+\.\d+\.\d+(?:-[\w.-]+)?)/i)?.[1];
    if(version!==options.compilerVersion)throw Error(`Expected Blood ${options.compilerVersion}; compiler reports ${version??'unknown'}`);
    await run('blood',['check'],args);
    const wasm=join(work,'module.wasm');
    await run('blood',['build',entry,'--emit','cdylib','--target','wasm32-unknown-unknown','-o',wasm],args);
    return await packWasm({...options,wasm});
  }catch(error){throw Error([error.message,error.stderr].filter(Boolean).join('\n'),{cause:error});}
  finally{await rm(work,{recursive:true,force:true});}
}

export { releaseCheck } from "./release.js";
