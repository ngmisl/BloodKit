// Optional integration test; npm install in an isolated temp project. No dependency on Vite at runtime.
import { mkdtemp, writeFile, mkdir, rm, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import {createRequire} from 'node:module';
import {testBrowser} from './browser-runtime.js';
import assert from 'node:assert/strict';
import { packWasm } from '../src/index.js';
const fixture=Uint8Array.from([0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11]);
const root=await mkdtemp(join(tmpdir(),'bk-vite-'));
try {
 const wasm=join(root,'fixture.wasm'),out=join(root,'pkg'),licenseFile=join(root,'LICENSE'),app=join(root,'app');
 const actual=process.env.BLOODKIT_WASM;
 const exportName=actual?'bk_add':'add';
 await writeFile(wasm,actual?await readFile(actual):fixture);await writeFile(licenseFile,actual?await readFile('examples/scalar/LICENSE'):'Generic test fixture, not Blood');
 await packWasm({wasm,out,name:'test-bloodkit',exports:[exportName],licenseFile,compilerVersion:'0.0.23'});
 await mkdir(app);await writeFile(join(app,'package.json'),JSON.stringify({name:'smoke',private:true,type:'module',dependencies:{'test-bloodkit':'file:../pkg'},devDependencies:{vite:'8.4.6','playwright-core':'1.58.2'}}));
 await writeFile(join(app,'index.html'),'<!doctype html><html lang="en"><head><title>BloodKit browser test</title></head><body><main><h1>BloodKit calculation</h1><output id="result" aria-label="Calculation result"></output></main><script type="module" src="/main.js"></script>');
 await writeFile(join(app,'main.js'),`import {instantiate} from 'test-bloodkit'; instantiate().then(api=>document.querySelector('#result').textContent=String(api.${exportName}(20,22)));\n`);
 await writeFile(join(app,'vite.config.js'),"export default {build:{assetsInlineLimit:0}};\n");
 const npm=process.platform==='win32'?'npm.cmd':'npm';
 execFileSync(npm,['install','--ignore-scripts','--no-audit','--no-fund'],{cwd:app,stdio:'inherit'});
 execFileSync(npm,['exec','--','vite','build'],{cwd:app,stdio:'inherit'});
 const assets=await readdir(join(app,'dist','assets'));
 assert.ok(assets.some(x=>x.endsWith('.wasm')),'Wasm asset must be emitted');
 const code=await readFile(join(app,'dist','assets',assets.find(x=>x.endsWith('.js'))),'utf8');
 assert.ok(code.includes('WebAssembly')&&!code.includes('node:fs'),'Browser loader must be selected');
 const {chromium}=createRequire(join(app,'package.json'))('playwright-core');
 await testBrowser(chromium,join(app,'dist'));
 console.log('Vite build emitted Wasm asset and selected browser loader. ' + (actual?'Supplied Blood Wasm.':'Generic fixture, not Blood.'));
}finally{await rm(root,{recursive:true,force:true});}
