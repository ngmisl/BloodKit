# BloodKit

Independent JavaScript distribution tooling for [Blood](https://github.com/anomalyco/blood). BloodKit does **not** replace the compiler, package manager, standard library, or first-party packages. It takes an already-compiled, freestanding WebAssembly library and produces a small npm-ready ES module with exact scalar TypeScript signatures and separate Node/browser loaders. No runtime dependency on BloodKit is added to generated libraries.

## Status

Experimental; no npm release yet. Blood 0.0.23 is pre-alpha. The old CSV, match and diff prototypes are retained in Git history and excluded from this release. See [live compiler and benchmark evidence](docs/EVIDENCE.md). We do not claim 100× speed or universal compatibility.

## Quick start

```sh
# Install Blood 0.0.23 using its official installer; Clang and wasm-ld may be required.
cd examples/scalar
blood check
blood build demo.root --emit cdylib --target wasm32-unknown-unknown -o demo.wasm
cd ../..
node src/cli.js inspect examples/scalar/demo.wasm
npm run demo
npm run bench
```

To package a library, create a config (paths relative to your current working directory):

```json
{"wasm":"examples/scalar/demo.wasm","out":"my-library","name":"my-blood-library","version":"0.1.0","compilerVersion":"0.0.23","exports":["bk_add","bk_sum_range"],"licenseFile":"LICENSE"}
```

Run `node src/cli.js pack config.json` and `cd my-library && npm pack` (does not publish). Include all applicable notices in the supplied license file; the compiler version is declarative, not automatically proven. Consumers install the generated tarball and use `const api = await instantiate(); api.bk_add(20,22)` after importing `instantiate` from their package. Node entry loads filesystem bytes; browser entry uses `fetch(new URL(..., import.meta.url))`, an established asset pattern for Vite. Vite 8.4.6 successfully built the generic Wasm fixture and emitted a separate Wasm asset. Run `node tests/vite-smoke.js` to reproduce (downloads Vite into a temporary project); full browser execution still needs verification. No Vite-specific plugin is needed yet.

## Boundary

Only import-free Wasm binaries with ordinary scalar function exports (i32, i64, f32, f64, zero/one result) are supported. `i64` is `bigint`, other scalars are `number`; Wasm integers are raw signed representations (unsigned reinterpretation is the caller's responsibility). No strings, slices, pointers, native ABI, WASI, host imports, async functions or automatic source type inference. Explicitly select exported public functions; runtime internals are not exposed by default. Only package trusted code; executing arbitrary Wasm can use unbounded CPU/memory. New instances share a compiled module but not mutable instance state.

## Evidence

`npm test` validates binary signature extraction and generated package execution using a clearly labelled generic Wasm fixture. `npm run demo` and `npm run bench` require an actual built `demo.wasm`; no synthetic fallback. The benchmark compares identical exact outputs using a JavaScript loop and a faster closed-form algorithm; results are environment-specific and not a compiler-wide claim.

## Ecosystem and attribution

Blood is developed by Anomaly, licensed MIT. This is an independent project, not endorsed by Anomaly. See [Anomaly's license](docs/ANOMALY-LICENSE.txt), [third-party notices](docs/ANOMALY-THIRD-PARTY-NOTICES.md), and [research](docs/ROADMAP.md). BloodKit's original integration code is MIT licensed. Do not publish before owner approval and real compiler/browser CI verification.
