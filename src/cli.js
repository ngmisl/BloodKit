#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { inspectWasm, packWasm } from './index.js';
const [command,...args]=process.argv.slice(2);
try {
  if(command==='inspect'&&args.length===1)console.log(JSON.stringify(inspectWasm(await readFile(args[0])),null,2));
  else if(command==='pack'&&args.length===1)console.log(JSON.stringify(await packWasm(JSON.parse(await readFile(args[0],'utf8'))),null,2));
  else {console.log('bloodkit inspect module.wasm\nbloodkit pack config.json\nPackage an already-compiled import-free Blood Wasm module. No compiler is bundled.');if(command&&command!=='--help')process.exitCode=1;}
} catch(error){console.error('BloodKit:',error.message);process.exitCode=1;}
