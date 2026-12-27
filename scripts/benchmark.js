import {performance} from 'node:perf_hooks';
import {isMatch} from '../packages/blood-match/index.js';
import {parseCSV} from '../packages/blood-csv/index.js';
function bench(name, fn) {
  for(let i=0;i<1000;i++) fn();
  const start=performance.now();
  const n=10000;
  for(let i=0;i<n;i++) fn();
  console.log(name+': '+((performance.now()-start)/n).toFixed(6)+' ms/op (JavaScript only)');
}
console.log('JS microbenchmarks. Not native Blood or cross-library comparisons.');
bench('glob',()=>isMatch('src/a/b/app.ts','**/*.ts'));
bench('csv',()=>parseCSV('a,b,c\n1,2,3\n"hello, world",4,5'));
