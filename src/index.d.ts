export type WasmType = 'i32'|'i64'|'f32'|'f64'|'v128'|'funcref'|'externref'|'unsupported';
export type Scalar = 'i32'|'u32'|'i64'|'u64'|'f32'|'f64';
export type Binding = {params:(Scalar|'bytes'|'utf8')[];result:Scalar|'void'};
export interface WasmExport {name:string; params:WasmType[]; results:WasmType[]; api?: {params:string[];result:string;explicit:boolean}}
export type ImportName = {module:string;name:string};
export type WasmImport = ImportName & (
  | {kind:'function'|'tag';params:WasmType[];results:WasmType[]}
  | {kind:'table';element:WasmType;min:number;max:number|null}
  | {kind:'memory';min:number;max:number|null;shared:boolean}
  | {kind:'global';type:WasmType;mutable:boolean}
);
export interface ModuleInspection {imports:WasmImport[];exports:WasmExport[];moduleExports:{name:string;kind:'function'|'table'|'memory'|'global'|'tag'}[]}
export interface Manifest {format:number;compilerVersion:string;source:string;sha256:string;abiSha256:string;bytes:number;exports:WasmExport[]}
export interface AbiCompatibility {compatible:boolean;removed:string[];changed:string[];added:string[];imports?:{compatible:boolean;removed:ImportName[];changed:ImportName[];added:ImportName[]}}
export declare function inspectModule(bytes:Uint8Array):ModuleInspection;
export declare function inspectWasm(bytes:Uint8Array):WasmExport[];
export declare function selectExports(bytes:Uint8Array,names:string[]):WasmExport[];
export declare function declarations(exports:WasmExport[]):string;
export declare function packWasm(options:{wasm:string;out:string;name:string;version?:string;exports:string[];licenseFile:string;compilerVersion:string;bindings?:Record<string,Binding>}):Promise<Manifest>;
export declare function verifyPackage(directory:string):Promise<Manifest>;
export declare function compareAbi(previous:{exports:WasmExport[];imports?:WasmImport[]},next:{exports:WasmExport[];imports?:WasmImport[]}):AbiCompatibility;
export declare function buildPackage(options:Omit<Parameters<typeof packWasm>[0],'wasm'> & {project:string;entry:string}):Promise<Manifest>;
export type ReleaseOptions = {directory:string;wasm:string;maxWasmBytes:number;maxPackageBytes:number;baseline?:string;requireTypes?:boolean} & (
  | {allowImports?:false;exports:string[];bindings?:Record<string,Binding>}
  | {allowImports:true;exports:string[]|'all';bindings?:never}
);
export interface ReleasePassport {
  format:'bloodkit-release-1'|'bloodkit-release-2';
  package:{name:string;version:string;packedBytes:number;unpackedBytes:number;files:number};
  wasm:{path:string;bytes:number;sha256:string};
  abiSha256:string;
  exports:WasmExport[];
  imports?:WasmImport[];
  importsSha256?:string;
  compatibility?:AbiCompatibility;
  passed:boolean;
  errors:string[];
}
export declare function releaseCheck(options:ReleaseOptions):Promise<ReleasePassport>;
