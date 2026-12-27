export type WasmType = 'i32'|'i64'|'f32'|'f64'|'unsupported';
export type Scalar = 'i32'|'u32'|'i64'|'u64'|'f32'|'f64';
export type Binding = {params:(Scalar|'bytes'|'utf8')[];result:Scalar|'void'};
export interface WasmExport {name:string; params:WasmType[]; results:WasmType[]; api?: {params:string[];result:string;explicit:boolean}}
export interface Manifest {format:number;compilerVersion:string;source:string;sha256:string;abiSha256:string;bytes:number;exports:WasmExport[]}
export declare function inspectWasm(bytes:Uint8Array):WasmExport[];
export declare function selectExports(bytes:Uint8Array,names:string[]):WasmExport[];
export declare function declarations(exports:WasmExport[]):string;
export declare function packWasm(options:{wasm:string;out:string;name:string;version?:string;exports:string[];licenseFile:string;compilerVersion:string;bindings?:Record<string,Binding>}):Promise<Manifest>;
export declare function verifyPackage(directory:string):Promise<Manifest>;
export declare function compareAbi(previous:{exports:WasmExport[]},next:{exports:WasmExport[]}):{compatible:boolean;removed:string[];changed:string[];added:string[]};
export declare function buildPackage(options:Omit<Parameters<typeof packWasm>[0],'wasm'> & {project:string;entry:string}):Promise<Manifest>;
export declare function releaseCheck(options:{directory:string;wasm:string;exports:string[];bindings?:Record<string,Binding>;maxWasmBytes:number;maxPackageBytes:number;baseline?:string;requireTypes?:boolean}):Promise<{format:string;package:{name:string;version:string;packedBytes:number;unpackedBytes:number;files:number};wasm:{path:string;bytes:number;sha256:string};abiSha256:string;exports:WasmExport[];passed:boolean;errors:string[]}>;
