import { readFile, realpath } from 'node:fs/promises';
import { resolve, relative, sep, isAbsolute } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { selectExports, inspectModule } from './index.js';
import { contracts, abiFingerprint, compareAbi, digest, importsFingerprint } from './contract.js';
const run=promisify(execFile);
const limit=(v,label)=>{if(!Number.isSafeInteger(v)||v<1)throw Error(label+' must be a positive integer');return v;};
/** Packer-neutral release passport. Reads an existing trusted package; never runs lifecycle scripts or publishes. */
export async function releaseCheck({directory,wasm,exports,bindings={},maxWasmBytes,maxPackageBytes,baseline,requireTypes=true,allowImports=false}){
  const root=await realpath(directory),modulePath=await realpath(resolve(root,wasm)),rel=relative(root,modulePath);
  if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Wasm must be inside package directory');
  const file=rel.split(sep).join('/'),bytes=await readFile(modulePath);
  if (typeof allowImports !== 'boolean') throw Error('allowImports must be a boolean');
  const info = inspectModule(bytes);
  let selected;
  if (allowImports) {
    if (!bindings || typeof bindings !== 'object' || Array.isArray(bindings) || Object.keys(bindings).length) throw Error('Explicit bindings are not supported in inspection-only mode');
    const names = exports === 'all' ? info.exports.map(e => e.name) : exports;
    if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length ||
        names.some(name => typeof name !== 'string')) throw Error('Explicit unique export names or "all" required');
    const available = new Map(info.exports.map(e => [e.name,e]));
    selected = names.map(name => {
      if (!available.has(name)) throw Error('Missing function export: '+name);
      return available.get(name);
    });
  } else {
    if (info.imports.length) throw Error('Host imports require allowImports: true (inspection only)');
    selected = contracts(selectExports(bytes,exports),bindings,info.exports,info.moduleExports);
  }
  const meta=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
  if(typeof meta.name!=='string'||typeof meta.version!=='string')throw Error('Package needs name and version');
  const npm=process.platform==='win32'?'npm.cmd':'npm';
  const {stdout}=await run(npm,['pack','--dry-run','--json','--ignore-scripts'],{cwd:root,timeout:60000,maxBuffer:16*1024*1024});
  const listing=JSON.parse(stdout)[0];
  if(!listing||!Array.isArray(listing.files)||!Number.isSafeInteger(listing.size))throw Error('Unexpected npm pack listing');
  const files=new Set(listing.files.map(x=>x.path)),errors=[];
  if(!files.has(file))errors.push('Wasm is missing from npm tarball');
  if(![...files].some(p=>/^(?:licen[cs]e|copying)(?:[./-]|$)/i.test(p)))errors.push('License file is missing from npm tarball');
  if(requireTypes){const types=meta.types??meta.typings??meta.exports?.['.']?.types;if(typeof types!=='string'||!files.has(types.replace(/^\.\//,'')))errors.push('Declared TypeScript types missing from npm tarball');}
  if(bytes.length>limit(maxWasmBytes,'maxWasmBytes'))errors.push('Wasm byte budget exceeded');
  if(listing.size>limit(maxPackageBytes,'maxPackageBytes'))errors.push('npm compressed byte budget exceeded');
  const passport={format:allowImports?'bloodkit-release-2':'bloodkit-release-1',package:{name:meta.name,version:meta.version,packedBytes:listing.size,unpackedBytes:listing.unpackedSize,files:files.size},wasm:{path:file,bytes:bytes.length,sha256:digest(bytes)},abiSha256:abiFingerprint(selected),exports:selected};
  if (allowImports) {
    passport.imports=info.imports;
    passport.importsSha256=importsFingerprint(info.imports);
  }
  if(baseline){const old=JSON.parse(await readFile(baseline,'utf8'));passport.compatibility=compareAbi(old,passport);if(passport.compatibility.removed.length||passport.compatibility.changed.length)errors.push('Public ABI changed');if(passport.compatibility.imports&&!passport.compatibility.imports.compatible)errors.push('Host import requirements changed');}
  return {...passport,passed:errors.length===0,errors};
}
