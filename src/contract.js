import { createHash } from 'node:crypto';
const raw = {i32:'i32',u32:'i32',i64:'i64',u64:'i64',f32:'f32',f64:'f64'};
const isSlice=t=>t==='bytes'||t==='utf8';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sorted=xs=>[...xs].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
/** Explicit source-level types are required: Wasm signatures do not retain signedness or ownership. */
export function contracts(selected, bindings={}, available=[], moduleExports=[]) {
  if(!bindings||typeof bindings!=='object'||Array.isArray(bindings))throw Error('bindings must be an object');
  for(const name of Object.keys(bindings))if(!selected.some(e=>e.name===name))throw Error('Binding must name a selected export: '+name);
  const result=selected.map(e=>{
    if(!Object.hasOwn(bindings,e.name))return {...e,api:{params:e.params,result:e.results[0]??'void',explicit:false}};
    const b=bindings[e.name];
    if(!b||!Array.isArray(b.params)||!b.params.every(t=>typeof t==='string'&&(Object.hasOwn(raw,t)||isSlice(t)))||!(typeof b.result==='string'&&(b.result==='void'||Object.hasOwn(raw,b.result))))throw Error('Invalid binding: '+e.name);
    const params=b.params.flatMap(t=>isSlice(t)?['i32','i32']:[raw[t]]),results=b.result==='void'?[]:[raw[b.result]];
    if(!equal(params,e.params)||!equal(results,e.results))throw Error('Binding does not match Wasm signature: '+e.name);
    return {...e,api:{params:[...b.params],result:b.result,explicit:true}};
  });
  if(result.some(e=>e.api.params.some(isSlice))){
    for(const [name,params,results] of [['blood_alloc',['i32','i32'],['i32']],['blood_free',['i32','i32'],[]]]){
      const e=available.find(x=>x.name===name);
      if(!e||!equal(e.params,params)||!equal(e.results,results))throw Error('Buffers need Blood allocator ABI: '+name);
    }
    if(!moduleExports.some(e=>e.name==='memory'&&e.kind==='memory'))throw Error('Buffers need exported Wasm memory');
  }
  return result;
}
export const abiFingerprint=exports=>digest(JSON.stringify(sorted(exports).map(e=>({name:e.name,params:e.params,results:e.results,api:e.api??{params:e.params,result:e.results[0]??'void',explicit:false}}))));
/** Conservative public ABI comparison: removed/changed exports break; additions are compatible. */
export function compareAbi(previous,next){
  if(!Array.isArray(previous?.exports)||!Array.isArray(next?.exports))throw Error('Expected BloodKit manifests');
  const old=new Map(previous.exports.map(e=>[e.name,e])),current=new Map(next.exports.map(e=>[e.name,e]));
  const removed=[],changed=[],added=[];
  for(const [name,e] of old){if(!current.has(name))removed.push(name);else if(abiFingerprint([e])!==abiFingerprint([current.get(name)]))changed.push(name);}
  for(const name of current.keys())if(!old.has(name))added.push(name);
  return {compatible:!removed.length&&!changed.length,removed:removed.sort(),changed:changed.sort(),added:added.sort()};
}
