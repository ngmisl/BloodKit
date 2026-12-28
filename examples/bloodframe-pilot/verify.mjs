// MIT; read-only compatibility experiment. Never instantiate third-party modules.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const cli = fileURLToPath(new URL('../../src/cli.js', import.meta.url));
const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
const artifacts = {
  base: { revision: '2af0dafad1b4e5f3d67a45d7bbb393150cbeadba', sha256: '87254a313d5446cae05f0b3cef7f751c5cd235eccf675a0e900f9c110bf00ef7' },
  head: { revision: '39a02b8e0a4d7c28c343c9f241eb11c9c4ceabc3', sha256: 'dec616039676cc80fe16571448611425d2122520c2d90a444fa00df7b4994ee7' },
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const input = process.argv.slice(2);
assert.equal(input.length, 2, 'Usage: node examples/bloodframe-pilot/verify.mjs base.wasm head.wasm');
const [base, head] = input.map((path, i) => {
  const bytes = readFileSync(path);
  const name = i === 0 ? 'base' : 'head';
  assert.equal(hash(bytes), artifacts[name].sha256, name + ' artifact hash mismatch');
  assert.ok(WebAssembly.validate(bytes), name + ' is not valid Wasm');
  return bytes;
});

function readU(bytes, offset) {
  let v = 0;
  for (let i = 0; i < 5; i++) {
    assert.ok(offset < bytes.length, 'Truncated LEB128');
    const b = bytes[offset++];
    v += (b & 127) * 2 ** (7*i);
    if ((b & 128) === 0) {
      assert.ok(v <= 0xffffffff, 'LEB128 overflow');
      return [v, offset];
    }
  }
  throw Error('Invalid u32 LEB128');
}
function u(n) {
  const b = [];
  do {
    const byte = n % 128;
    n = Math.floor(n/128);
    b.push(byte | (n ? 128 : 0));
  } while(n);
  return Buffer.from(b);
}
// Only edit the export section of the verified head binary. The mismatch
// points the existing name at bf_profile's six-parameter function index.
function mutate(mode) {
  const parts = [head.subarray(0,8)];
  let found = false;
  for (let p=8; p<head.length;) {
    const kind = head[p];
    const [size, start] = readU(head,p+1);
    const end = start+size;
    assert.ok(end <= head.length, 'Truncated section');
    if (kind !== 7) {
      parts.push(head.subarray(p,end));
    } else {
      assert.ok(!found, 'Duplicate export section');
      found = true;
      const [count, first] = readU(head,start);
      let q = first;
      let entries = [];
      for(let i=0;i<count;i++) {
        const [len, nameStart] = readU(head,q);
        const name = head.subarray(nameStart,nameStart+len);
        const k = head[nameStart+len];
        const [index, next] = readU(head,nameStart+len+1);
        entries.push({name,k,index});
        q=next;
      }
      assert.equal(q,end);
      const profile = entries.find(e=>e.name.toString()==='bf_profile' && e.k===0);
      const gather = entries.find(e=>e.name.toString()==='bf_gather' && e.k===0);
      assert.ok(profile && gather, 'Missing expected function exports');
      if (mode==='remove') entries=entries.filter(e=>e!==gather);
      else gather.index=profile.index;
      const data=Buffer.concat([u(entries.length), ...entries.flatMap(e=>[u(e.name.length),e.name,Buffer.from([e.k]),u(e.index)])]);
      parts.push(Buffer.from([7]),u(data.length),data);
    }
    p=end;
  }
  assert.ok(found);
  const result=Buffer.concat(parts);
  assert.ok(WebAssembly.validate(result), mode+' fixture is invalid');
  return result;
}

const temp = mkdtempSync(join(tmpdir(),'bloodkit-bloodframe-'));
try {
  const modules = {base,head,removed:mutate('remove'),mismatch:mutate('mismatch')};
  const manifests = {};
  const binaries = {};
  function run(args, expectedExit) {
    const res = spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
    if(res.error) throw res.error;
    assert.equal(res.status, expectedExit, res.stderr);
    return JSON.parse(res.stdout);
  }
  for (const [name,bytes] of Object.entries(modules)) {
    const file=join(temp,name+'.wasm');
    const manifest=join(temp,name+'.json');
    writeFileSync(file,bytes);
    const exports=run(['inspect',file],0).filter(x=>x.name.startsWith('bf_'));
    writeFileSync(manifest,JSON.stringify({exports}));
    manifests[name]={file:manifest,exports};
    binaries[name]={bytes:bytes.length,sha256:hash(bytes),validWasm:true,...(artifacts[name]?{revision:artifacts[name].revision}:{})};
  }
  const expected = {
    base: {compatible:true,removed:[],changed:[],added:[]},
    head: {compatible:true,removed:[],changed:[],added:['bf_profile']},
    removed: {compatible:false,removed:['bf_gather'],changed:[],added:['bf_profile']},
    mismatch: {compatible:false,removed:[],changed:['bf_gather'],added:['bf_profile']},
  };
  const comparisons = [];
  for (const [candidate,diagnostic] of Object.entries(expected)) {
    const exitCode = diagnostic.compatible?0:1;
    const actual=run(['abi-check',manifests.base.file,manifests[candidate].file],exitCode);
    assert.deepEqual(actual,diagnostic);
    comparisons.push({candidate,exitCode,diagnostic:actual});
  }
  console.log(JSON.stringify({bloodkitVersion:version,node:process.version,scope:'Public bf_* function exports only; no module instantiation',binaries,signatures:Object.fromEntries(Object.entries(manifests).map(([name,m])=>[name,m.exports.filter(e=>['bf_gather','bf_profile'].includes(e.name))])),comparisons},null,2));
} finally {
  rmSync(temp,{recursive:true,force:true});
}
