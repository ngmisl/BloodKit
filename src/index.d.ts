export type WasmType = 'i32'|'i64'|'f32'|'f64'|'unsupported';
export interface WasmExport {name:string; params:WasmType[]; results:WasmType[]}
export declare function inspectWasm(bytes:Uint8Array):WasmExport[];
export declare function selectExports(bytes:Uint8Array,names:string[]):WasmExport[];
export declare function declarations(exports:WasmExport[]):string;
export declare function packWasm(options:{wasm:string;out:string;name:string;version?:string;exports:string[];licenseFile:string;compilerVersion:string}):Promise<{format:number;compilerVersion:string;source:string;sha256:string;bytes:number;exports:WasmExport[]}>;
