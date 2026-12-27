import test from 'node:test';
import assert from 'node:assert/strict';
import {isMatch,filter} from '../packages/blood-match/index.js';
import {diffLines} from '../packages/blood-diff/index.js';
import {parseCSV,stringifyCSV} from '../packages/blood-csv/index.js';
test('glob matching',()=>{
  assert.equal(isMatch('src/app.ts','**/*.ts'),true);
  assert.equal(isMatch('app.ts','**/*.ts'),true);
  assert.equal(isMatch('src/a.js','**/*.ts'),false);
  assert.equal(isMatch('foo/a.ts','foo/*.ts'),true);
  assert.equal(isMatch('foo/bar/a.ts','foo/*.ts'),false);
  assert.equal(isMatch('src/app.ts',['**/*.ts','!src/app.ts']),false);
  assert.deepEqual(filter(['a.ts','b.js'],'*.ts'),['a.ts']);
  assert.equal(isMatch('.hidden','*',{dot:false}),false);
});
test('diff reconstructs old and new',()=>{
  const ops=diffLines('a\nb\nc','a\nx\nc');
  assert.equal(ops.filter(x=>x.type!=='add').map(x=>x.value).join('\n'),'a\nb\nc');
  assert.equal(ops.filter(x=>x.type!=='remove').map(x=>x.value).join('\n'),'a\nx\nc');
  assert.throws(()=>diffLines('x\n'.repeat(1500),'y\n'.repeat(1500)),RangeError);
});
test('CSV strict quoted fields and roundtrip',()=>{
  const rows=[['name','note'],['Ada','hello, "world"'],['Bob','multi\nline'],['','']];
  assert.deepEqual(parseCSV(stringifyCSV(rows)),rows);
  assert.deepEqual(parseCSV(''),[]);
  assert.deepEqual(parseCSV('a,b\r\nc,d\r\n'),[['a','b'],['c','d']]);
  assert.throws(()=>parseCSV('"broken'),SyntaxError);
  assert.throws(()=>parseCSV('"a"junk'),SyntaxError);
});
