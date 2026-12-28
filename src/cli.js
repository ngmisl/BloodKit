#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { inspectWasm, inspectModule, packWasm, verifyPackage, compareAbi, buildPackage, releaseCheck } from './index.js';
const [command,...args]=process.argv.slice(2);
try {
  if(command==='inspect'&&args.length===1)console.log(JSON.stringify(inspectWasm(await readFile(args[0])),null,2));
  else if(command==='inspect'&&args.length===2&&args[0]==='--details')console.log(JSON.stringify(inspectModule(await readFile(args[1])),null,2));
  else if(command==='pack'&&args.length===1)console.log(JSON.stringify(await packWasm(JSON.parse(await readFile(args[0],'utf8'))),null,2));
  else if(command==='build'&&args.length===1)console.log(JSON.stringify(await buildPackage(JSON.parse(await readFile(args[0],'utf8'))),null,2));
  else if(command==='release-check'&&args.length===1){const report=await releaseCheck(JSON.parse(await readFile(args[0],'utf8')));console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;}
  else if(command==='verify'&&args.length===1)console.log(JSON.stringify(await verifyPackage(args[0]),null,2));
  else if(command==='abi-check'&&args.length===2){const result=compareAbi(...await Promise.all(args.map(async p=>JSON.parse(await readFile(p,'utf8')))));console.log(JSON.stringify(result,null,2));if(!result.compatible)process.exitCode=1;}
  else {console.log('bloodkit release-check release.json\nbloodkit build config.json\nbloodkit verify package-directory\nbloodkit abi-check old/bloodkit.json new/bloodkit.json\nbloodkit inspect [--details] module.wasm\nbloodkit pack config.json\nPackage an already-compiled import-free Blood Wasm module. No compiler is bundled.');if(command&&command!=='--help')process.exitCode=1;}
} catch(error){console.error('BloodKit:',error.message);process.exitCode=1;}
