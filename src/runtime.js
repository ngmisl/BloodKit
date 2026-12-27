// Self-contained runtime source copied into generated packages, no external runtime dependency.
export function createApi(instance, contracts) {
  const e=instance.exports;
  e.__wasm_call_ctors?.();
  const api=Object.create(null);
  function scalar(type,value){
    if(type==='i64'||type==='u64'){
      if(typeof value!=='bigint'||(type==='i64'?BigInt.asIntN(64,value)!==value:BigInt.asUintN(64,value)!==value))throw new RangeError('Expected '+type);
    } else if(type==='i32'||type==='u32'){
      if(!Number.isInteger(value)||value<(type==='i32'?-2147483648:0)||value>(type==='i32'?2147483647:4294967295))throw new RangeError('Expected '+type);
    } else if(typeof value!=='number')throw new TypeError('Expected '+type);
    return value;
  }
  for(const {name,api:spec} of contracts){
    if(!spec.explicit){api[name]=e[name];continue;}
    api[name]=(...args)=>{
      if(args.length!==spec.params.length)throw new TypeError('Incorrect argument count for '+name);
      const flat=[],allocations=[];
      try{
        let total=0;
        for(let i=0;i<args.length;i++){
          const t=spec.params[i],value=args[i];
          if(t!=='bytes'&&t!=='utf8'){flat.push(scalar(t,value));continue;}
          if(t==='utf8'&&(typeof value!=='string'||value.length>16*1024*1024))throw new TypeError('Expected bounded UTF-8 string');
          if(t==='bytes'&&!(value instanceof Uint8Array))throw new TypeError('Expected Uint8Array');
          const bytes=t==='utf8'?new TextEncoder().encode(value):value;
          total+=bytes.byteLength;if(total>16*1024*1024)throw new RangeError('Total input exceeds 16 MiB');
          if(!bytes.byteLength){flat.push(0,0);continue;}
          const n=bytes.byteLength,p=e.blood_alloc(n,16)>>>0;
          if(!p)throw new RangeError('Blood allocation failed');
          allocations.push([p,n]);
          // A fresh view is required after each allocation: Wasm memory may have grown.
          new Uint8Array(e.memory.buffer,p,n).set(bytes);flat.push(p,n);
        }
        const result=e[name](...flat);
        if(spec.result==='u32')return result>>>0;
        if(spec.result==='u64')return BigInt.asUintN(64,result);
        return result;
      } finally {for(let i=allocations.length-1;i>=0;i--)e.blood_free(...allocations[i]);}
    };
  }
  return Object.freeze(api);
}
