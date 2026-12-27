import {parseCSV,stringifyCSV} from '../packages/blood-csv/index.js';
import {isMatch} from '../packages/blood-match/index.js';
import {diffLines} from '../packages/blood-diff/index.js';
console.log('BloodKit — JS-backed prototype; Blood native/Wasm is not yet integrated');
console.log('CSV roundtrip:',JSON.stringify(parseCSV(stringifyCSV([['one','two'],['3,4','five']]))));
console.log('Glob src/app.ts:',isMatch('src/app.ts','**/*.ts'));
console.log('Diff:',JSON.stringify(diffLines('old\nvalue','new\nvalue')));
console.log('No native Blood performance claims.');
