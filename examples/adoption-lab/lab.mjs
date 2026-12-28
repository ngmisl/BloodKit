// SPDX-License-Identifier: MIT
// Generic, hand-encoded core Wasm, not compiled Blood. No external compiler needed.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const cli = fileURLToPath(new URL('./node_modules/@viktosou/bloodkit/src/cli.js', import.meta.url));
const license = await readFile(new URL('../../LICENSE', import.meta.url), 'utf8');
const root = await mkdtemp(join(tmpdir(), 'bloodkit-lab-'));
const pkg = join(root, 'candidate');
const baseline = join(root, 'baseline.json');
const configFile = join(root, 'release.json');

function fixture(wide = false) {
  // (func (export "add") (param i32 i32) (result i32) local.get 0 local.get 1 i32.add)
  // The second version uses i64 operands/result and i64.add instead.
  const type = wide ? 0x7e : 0x7f;
  return Uint8Array.from([0,97,115,109,1,0,0,0,1,7,1,96,2,type,type,1,type,
    3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,wide ? 0x7c : 0x6a,11]);
}

async function candidate({wide = false, omitWasm = false, version = '1.0.0'} = {}) {
  const bytes = fixture(wide);
  const { instance } = await WebAssembly.instantiate(bytes);
  assert.equal(wide ? instance.exports.add(20n, 22n) : instance.exports.add(20, 22), wide ? 42n : 42);
  await writeFile(join(pkg, 'module.wasm'), bytes);
  await writeFile(join(pkg, 'package.json'), JSON.stringify({
    name: 'bloodkit-lab-fixture', version, type: 'module', license: 'MIT',
    types: 'index.d.ts', exports: { '.': { types: './index.d.ts', import: './index.mjs' } },
    files: ['index.mjs', 'index.d.ts', 'LICENSE', ...(omitWasm ? [] : ['module.wasm'])]
  }));
  await writeFile(join(pkg, 'index.mjs'), "import { readFile } from 'node:fs/promises';\nexport async function instantiate() { const { instance } = await WebAssembly.instantiate(await readFile(new URL('./module.wasm', import.meta.url))); return instance.exports; }\n");
  const t = wide ? 'bigint' : 'number';
  await writeFile(join(pkg, 'index.d.ts'), `export declare function instantiate(): Promise<{add(a: ${t}, b: ${t}): ${t}}>;`);
  await writeFile(join(pkg, 'LICENSE'), license);
}

async function check(label, overrides, expectedError) {
  const config = { directory: pkg, wasm: 'module.wasm', exports: ['add'], maxWasmBytes: 1024,
    maxPackageBytes: 16384, ...overrides };
  await writeFile(configFile, JSON.stringify(config));
  const result = spawnSync(process.execPath, [cli, 'release-check', configFile], {
    cwd: root, encoding: 'utf8', timeout: 70000
  });
  if (result.error) throw result.error;
  assert.equal(result.status, expectedError ? 1 : 0, result.stderr || result.stdout);
  const report = JSON.parse(result.stdout);
  assert.equal(report.passed, !expectedError);
  if (expectedError) assert.ok(report.errors.includes(expectedError), JSON.stringify(report.errors));
  console.log(`${expectedError ? 'BLOCKED' : 'PASS   '}  ${label} | Wasm ${report.wasm.bytes} B | npm ${report.package.packedBytes} B`);
  if (expectedError) console.log(`         ${expectedError}`);
  return report;
}

try {
  await mkdir(pkg);
  await candidate();
  const initial = await check('Original npm candidate', {});
  await writeFile(baseline, JSON.stringify(initial));
  await candidate({wide: true, version: '1.0.1'});
  const changed = await check('Accidental i32 → i64 ABI change', {baseline}, 'Public ABI changed');
  assert.deepEqual(changed.compatibility.changed, ['add']);
  await candidate({omitWasm: true, version: '1.0.1'});
  await check('Wasm excluded from npm files', {baseline}, 'Wasm is missing from npm tarball');
  await candidate({version: '1.0.1'});
  await check('Wasm exceeds configured budget', {baseline, maxWasmBytes: 1}, 'Wasm byte budget exceeded');
  await check('Compressed npm artifact exceeds budget', {baseline, maxPackageBytes: 1}, 'npm compressed byte budget exceeded');
  await check('Repaired npm candidate', {baseline});
  console.log('\nVerified: 2 passing releases and 4 blocked regressions. Nothing published.');
} finally {
  await rm(root, {recursive: true, force: true});
}
