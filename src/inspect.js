// Core WebAssembly inspection: validate/compile metadata, never instantiate.
const valueTypes = new Map([
  [0x7f, 'i32'], [0x7e, 'i64'], [0x7d, 'f32'], [0x7c, 'f64'],
  [0x7b, 'v128'], [0x70, 'funcref'], [0x6f, 'externref']
]);
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function reader(bytes) {
  let offset = 0;
  const byte = () => {
    if (offset >= bytes.length) throw Error('Truncated Wasm section');
    return bytes[offset++];
  };
  const u32 = () => {
    let n = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = byte();
      n += (b & 127) * 2 ** shift;
      if (!(b & 128)) {
        if (n > 0xffffffff) throw Error('Invalid u32');
        return n;
      }
    }
    throw Error('Invalid LEB128');
  };
  const take = n => {
    if (n > bytes.length - offset) throw Error('Truncated Wasm section');
    const result = bytes.subarray(offset, offset + n);
    offset += n;
    return result;
  };
  const vector = fn => {
    const n = u32();
    if (n > bytes.length - offset) throw Error('Invalid Wasm vector');
    return Array.from({ length: n }, fn);
  };
  return { byte, u32, take, vector, name: () => decoder.decode(take(u32())),
    done: () => offset === bytes.length };
}

function valueType(r) {
  const type = valueTypes.get(r.byte());
  if (!type) throw Error('Unsupported Wasm value type (typed references/GC not supported)');
  return type;
}

function limits(r, memory) {
  const flags = r.u32();
  // Do not silently truncate memory64/table64 or custom page-size encodings.
  if (flags > (memory ? 3 : 1)) throw Error('Unsupported Wasm limits encoding');
  const min = r.u32();
  const max = flags & 1 ? r.u32() : null;
  return { min, max, ...(memory ? { shared: Boolean(flags & 2) } : {}) };
}

/** Inspect core function exports and host import descriptors without executing a module. */
export function inspectModule(bytes) {
  if (!(bytes instanceof Uint8Array)) throw TypeError('Expected Uint8Array');
  const module = new WebAssembly.Module(bytes);
  const r = reader(bytes.subarray(8));
  let signatures = [], functions = [], rawExports = [], imports = [];
  const signature = index => {
    const type = signatures[index];
    if (!type) throw Error('Missing Wasm function type');
    return { params: [...type.params], results: [...type.results] };
  };
  while (!r.done()) {
    const id = r.byte(), s = reader(r.take(r.u32()));
    if (id === 1) {
      signatures = s.vector(() => {
        if (s.byte() !== 0x60) throw Error('Only core function types are supported (no GC types)');
        return { params: s.vector(() => valueType(s)), results: s.vector(() => valueType(s)) };
      });
    } else if (id === 2) {
      imports = s.vector(() => {
        const module = s.name(), name = s.name(), kind = s.byte();
        const common = { module, name };
        if (kind === 0) {
          const index = s.u32();
          functions.push(index); // imported functions precede defined functions in the index space
          return { ...common, kind: 'function', ...signature(index) };
        }
        if (kind === 1) return { ...common, kind: 'table', element: valueType(s), ...limits(s, false) };
        if (kind === 2) return { ...common, kind: 'memory', ...limits(s, true) };
        if (kind === 3) return { ...common, kind: 'global', type: valueType(s), mutable: Boolean(s.byte()) };
        if (kind === 4) {
          if (s.byte() !== 0) throw Error('Unsupported Wasm tag attribute');
          return { ...common, kind: 'tag', ...signature(s.u32()) };
        }
        throw Error('Unsupported Wasm import kind');
      });
    } else if (id === 3) {
      for (const index of s.vector(() => s.u32())) functions.push(index);
    } else if (id === 7) {
      rawExports = s.vector(() => ({ name: s.name(), kind: s.byte(), index: s.u32() }));
    } else continue;
    if (!s.done()) throw Error('Unsupported Wasm section encoding');
  }
  const exports = rawExports.filter(e => e.kind === 0).map(e => ({
    name: e.name, ...signature(functions[e.index])
  }));
  // Cross-check the names/kinds from the independent engine parser.
  const nativeImports = WebAssembly.Module.imports(module);
  if (nativeImports.length !== imports.length || nativeImports.some((e, i) =>
    e.module !== imports[i].module || e.name !== imports[i].name || e.kind !== imports[i].kind
  )) throw Error('Wasm import metadata mismatch');
  const moduleExports = WebAssembly.Module.exports(module);
  const nativeFunctions = moduleExports.filter(e => e.kind === 'function');
  if (nativeFunctions.length !== exports.length ||
    nativeFunctions.some((e, i) => e.name !== exports[i].name)) throw Error('Wasm export metadata mismatch');
  return { imports, exports, moduleExports };
}

/** Read all core function signatures; no host objects or instances are created. */
export function inspectWasm(bytes) {
  return inspectModule(bytes).exports;
}
