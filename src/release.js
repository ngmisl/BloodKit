import { readFile, realpath } from 'node:fs/promises';
import { resolve, relative, sep, isAbsolute } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { selectExports, inspectWasm } from './index.js';
import { contracts, abiFingerprint, compareAbi, digest } from './contract.js';
const run=promisify(execFile);
const limit=(v,label)=>{if(!Number.isSafeInteger(v)||v<1)throw Error(label+' must be a positive integer');return v;};
/** Packer-neutral release passport. Reads an existing trusted package; never runs lifecycle scripts or publishes. */
export async function releaseCheck({directory,wasm,exports,bindings={},maxWasmBytes,maxPackageBytes,baseline,requireTypes=true}){
  const root=await realpath(directory),modulePath=await realpath(resolve(root,wasm)),rel=relative(root,modulePath);
  if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Wasm must be inside package directory');
  const file=rel.split(sep).join('/'),bytes=await readFile(modulePath);
  const selected=contracts(selectExports(bytes,exports),bindings,inspectWasm(bytes),WebAssembly.Module.exports(new WebAssembly.Module(bytes)));
  const meta=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
  if(typeof meta.name!=='string'||typeof meta.version!=='string')throw Error('Package needs name and version');
  const npm=process.platform==='win32'?'npm.cmd':'npm';
  const {stdout}=await run(npm,['pack','--dry-run','--json','--ignore-scripts'],{cwd:root,timeout:60000,maxBuffer:16*1024*1024});
  const listing=JSON.parse(stdout)[0];
  if(!listing||!Array.isArray(listing.files)||!Number.isSafeInteger(listing.size))throw Error('Unexpected npm pack listing');
  const files=new Set(listing.files.map(x=>x.path)),errors=[];
  if(!files.has(file))errors.push('Wasm is missing from npm tarball');
  if(![...files].some(p=>/^licen[cs]e(?:[./-]|$)/i.test(p)))errors.push('License file is missing from npm tarball');
  if(requireTypes){const types=meta.types??meta.typings??meta.exports?.['.']?.types;if(typeof types!=='string'||!files.has(types.replace(/^\.\//,'')))errors.push('Declared TypeScript types missing from npm tarball');}
  if(bytes.length>limit(maxWasmBytes,'maxWasmBytes'))errors.push('Wasm byte budget exceeded');
  if(listing.size>limit(maxPackageBytes,'maxPackageBytes'))errors.push('npm compressed byte budget exceeded');
  const passport={format:'bloodkit-release-1',package:{name:meta.name,version:meta.version,packedBytes:listing.size,unpackedBytes:listing.unpackedSize,files:files.size},wasm:{path:file,bytes:bytes.length,sha256:digest(bytes)},abiSha256:abiFingerprint(selected),exports:selected};
  if(baseline){const old=JSON.parse(await readFile(baseline,'utf8'));passport.compatibility=compareAbi(old,passport);if(!passport.compatibility.compatible)errors.push('Public ABI changed');}
  return {...passport,passed:errors.length===0,errors};
}
