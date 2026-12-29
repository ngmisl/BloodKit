<div align="center">
  <img src="https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-logo.svg" alt="BLOODKIT" width="560">
  <h1>BloodKit</h1>
  <p><strong>Build. Check. Ship.</strong></p>
  <p>WebAssembly release validation for npm. Blood-to-JavaScript packaging when you need it.</p>
  <p><a href="https://www.npmjs.com/package/@viktosou/bloodkit">npm</a> · <a href="#quickstart">Quickstart</a> · <a href="#release-validation-for-existing-wasm-packages">Release validation</a> · <a href="#github-actions">GitHub Actions</a> · <a href="#evidence">Evidence</a></p>
  <p><a href="https://ngmisl.github.io/awesome-blood/"><img src="https://img.shields.io/badge/Awesome-Blood-7a1f2b" alt="Awesome Blood"></a></p>
  <img src="https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-cinematic.gif" alt="Illustration comparing manual WebAssembly packaging with the BloodKit release workflow" width="100%">
</div>

BloodKit checks whether a WebAssembly npm package contains the files it promises, stays within its size budget, and preserves its selected public function signatures and host import requirements between releases. It produces a machine-readable **release passport** and exits nonzero when a configured check fails.

For authors using the [Blood programming language](https://github.com/anomalyco/blood), it also provides optional import-free Wasm packaging with JavaScript loaders and TypeScript declarations. For Rust/wasm-bindgen, C++/Emscripten and other supported core Wasm outputs, keep your existing compiler, bindings and runtime: use BloodKit solely as an inspection and release gate.

**MIT licensed · zero runtime dependencies · Node.js 20+ · no API key, paid service or publish credentials required for checks.**

## Quickstart

Install as a pinned development dependency in the project that creates your npm package:

```sh
npm install --save-dev --save-exact @viktosou/bloodkit
npx --no-install bloodkit --help
```

Already have a compiled Wasm file?

```sh
npx --no-install bloodkit inspect --details path/to/module.wasm
```

You get the function signatures, host imports and exported names/kinds as JSON. Inspection validates/compiles metadata through the Node WebAssembly engine; it does **not** instantiate the module, execute its start function or call any host function.

### Try a real npm artifact

This independent example uses the publicly released Emscripten-based `svgplot-wasm@2.5.0`. Run in a new temporary directory on macOS/Linux with Node 20+ and npm. No Blood compiler or third-party runtime execution is needed.

```sh
mkdir bloodkit-try && cd bloodkit-try
npm init -y
npm install --save-dev --save-exact --ignore-scripts @viktosou/bloodkit@0.2.0
npm pack --ignore-scripts svgplot-wasm@2.5.0
tar -xzf svgplot-wasm-2.5.0.tgz
npx --no-install bloodkit inspect --details package/line-engine.wasm > inspection.json
```

Create `release.json` beside the extracted `package` directory:

```json
{
  "directory": "package",
  "wasm": "line-engine.wasm",
  "allowImports": true,
  "exports": "all",
  "maxWasmBytes": 1000000,
  "maxPackageBytes": 1000000
}
```

```sh
npx --no-install bloodkit release-check release.json > passport.json
node -e 'const r=require("./passport.json"); console.log({passed:r.passed, imports:r.imports.length, functions:r.exports.length, wasmBytes:r.wasm.bytes, packageBytes:r.package.packedBytes})'
```

Verified against the published BloodKit 0.2.0 CLI: `passed: true`, 35 imports, 8 exported functions, 827,860 Wasm bytes, and 825,181 compressed npm dry-run bytes on Node 24.24.0/npm 11.21.3. This is an artifact-inspection smoke test, not a runtime or speed benchmark. SVGPlot is an independent project; this example does not imply endorsement.

## Choose your workflow

| Your existing project | What BloodKit adds | What stays yours |
| --- | --- | --- |
| Blood library, no JS bindings yet | Optional Wasm packaging, JS loaders, TypeScript declarations | Official Blood compiler and library code |
| Rust / wasm-bindgen / wasm-pack | Host-import inspection, function ABI and npm release checks | Rust compiler, wasm-bindgen glue |
| C/C++ / Emscripten | Host-import inspection, export drift and package budgets | Emscripten loader and execution environment |
| Existing JS/TS Wasm npm package | Pack-list checks, fingerprints, JSON reports, baseline comparisons | Your build, runtime and publisher |

BloodKit makes no assumption about the source language in inspection-only mode. See [supported Wasm boundaries](#supported-wasm-boundaries) before adopting it.

```mermaid
flowchart LR
    A["Blood compiler"] --> B["Compiled Wasm"]
    B --> C["Optional BloodKit pack"]
    C --> D["npm candidate"]
    E["Existing Rust / C++ / other build"] --> D
    D --> F["BloodKit release-check"]
    G["Previous trusted passport"] --> F
    F --> H{"Contract passes?"}
    H -->|Yes| I["Existing consumer tests and publish workflow"]
    H -->|No| J["Review or fix"]
```

## Release validation for existing Wasm packages

Build your npm package using its existing compiler and binding tools. Point BloodKit at the built package directory (not the project source unless that is the package root).

Example, from the project root:

```json
{
  "directory": "dist/pkg",
  "wasm": "module.wasm",
  "allowImports": true,
  "exports": ["public_function"],
  "maxWasmBytes": 2000000,
  "maxPackageBytes": 3000000,
  "requireTypes": true
}
```

Replace the paths, selected exported function names and byte budgets with your actual release contract. Use `inspect --details` to find the names first. Use `"exports": "all"` only if you intend to inventory every raw exported function; stable named exports are preferable for a maintained ABI baseline.

```sh
mkdir -p reports
npx --no-install bloodkit release-check release.json > reports/current.json
```

Store reports outside the packaged directory, so they are not accidentally included in the next npm tarball. The CLI produces JSON on stdout, exits with status 0 for a passing check and status 1 for a failed check or invalid configuration. A configuration/parse error can produce stderr without a JSON report.

### Configuration reference

| Field | Required | Meaning |
| --- | --- | --- |
| `directory` | Yes | Built npm package directory, relative to the CLI working directory (or absolute). |
| `wasm` | Yes | Wasm path inside that directory. |
| `exports` | Yes | Unique explicit function names; `"all"` is available in inspection-only mode. |
| `maxWasmBytes` | Yes | Positive integer raw Wasm byte limit. |
| `maxPackageBytes` | Yes | Positive integer compressed npm dry-run tarball byte limit. |
| `allowImports` | No | Default `false`. Set `true` for host-import inspection and raw function signatures. |
| `requireTypes` | No | Default `true`. Checks the declared entry-point TypeScript file is packed. Set `false` only if types are intentionally not part of your contract. |
| `baseline` | No | Path to the trusted previous JSON passport, relative to CLI working directory. |
| `bindings` | No | Explicit signedness/borrowed-buffer contract for import-free scalar mode only; omit in inspection-only mode. |

### What passes or fails?

| Check | What is actually measured |
| --- | --- |
| Wasm inclusion | The configured binary appears in npm's dry-run packing list. |
| License file | A conventional LICENSE, LICENCE or COPYING filename is included; not a license-compliance audit. |
| Type declarations | The root declared types entry appears in the packing list; not a TypeScript API consistency check. |
| Artifact budgets | Raw Wasm bytes and compressed npm dry-run bytes. |
| Public function ABI | Selected function names, parameter/result types and explicit binding contracts, compared to the baseline. |
| Host requirements | In opt-in mode, all imported functions, tables, memories, globals and tags, compared to the baseline. |

A release passport contains `package`, `wasm` (path, bytes, SHA-256), `abiSha256`, `exports`, `passed` and `errors`. Inspection-only mode adds `imports` and the order-independent `importsSha256`. A provided baseline adds `compatibility`.

The checker runs `npm pack --dry-run --json --ignore-scripts` in the candidate directory. It does not create or publish the actual tarball, execute package lifecycle scripts, or prove that a separately published artifact matches the candidate. For exact-artifact release workflows, keep your existing tarball digest, clean consumer tests and publication of the same tested file.

### Block accidental breaking changes

1. Run a passing release check on the last approved release.
2. Save that report as a reviewed baseline, e.g. `reports/baseline.json`.
3. Add `"baseline": "reports/baseline.json"` to the next release config.
4. Re-run the check after each candidate build.

You can compare two existing passports directly:

```sh
npx --no-install bloodkit abi-check reports/baseline.json reports/current.json
```

| Change to the contract | Result |
| --- | --- |
| Add a selected function export | Compatible |
| Remove a previously selected function export | Breaking |
| Change a selected function signature | Breaking |
| Add or change a required host import | Breaking |
| Remove an entire host import name | Compatible |
| Change an imported memory/table limit | Conservatively breaking |

When a breaking change is intentional, update the reviewed baseline and version the library appropriately. A matching fingerprint does not prove identical output, behavior, security or provenance.

## GitHub Actions

Use the standalone npm CLI in CI for the full 0.2.0 inspection feature. Install it as an exact dev dependency and commit the lockfile. In your existing workflow, run this after installing dependencies and building your package:

```yaml
- name: Validate Wasm npm release
  run: |
    mkdir -p reports
    npx --no-install bloodkit release-check release.json > reports/current.json

- name: Upload release passport
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: bloodkit-release-passport
    path: reports/current.json
```

Use your normal `npm ci` and build steps before this gate. The failing command fails the job; uploading a report does not override the failure. For a production workflow, pin third-party actions to reviewed commit SHAs.

The existing [BloodKit Wasm Release Check GitHub Action](https://github.com/z99wE/BloodKit/blob/action-v1.0.0/action.yml) is also available for **import-free scalar** packages. Its immutable `action-v1.0.0` tag uses an integrity-pinned 0.1.1 CLI, so it does **not** support the new host-import passport yet.

```yaml
- name: Check an import-free Wasm package
  id: bloodkit
  uses: z99wE/BloodKit@action-v1.0.0
  with:
    config: release.json
```

Inputs: `config` (required), `working-directory` (optional). Outputs: `passed`, `report-path`, `abi-sha256`, `wasm-bytes`, `package-bytes`. Runs on Linux GitHub Actions with npm available. No publication permissions are required. Use the standalone pinned CLI above for host-importing modules.

## Package Blood libraries for JavaScript and TypeScript

<img src="https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-demo.gif" alt="Developer walkthrough: compile Blood, package Wasm, check the ABI and call from JavaScript" width="760">

BloodKit delegates compilation to the official Blood compiler. It does not replace the toolchain, package manager or bundler. The optional packaging workflow supports import-free scalar core Wasm and explicitly declared borrowed-byte buffers.

To reproduce the real compiled example, clone the repo and install the official Blood 0.0.23 toolchain plus Clang/wasm-ld as required. From the checkout root, with no existing `generated-demo` directory:

```sh
node src/cli.js build examples/build-config.json
node src/cli.js verify generated-demo
node src/cli.js release-check examples/release-config.json
(cd generated-demo && npm pack --ignore-scripts)
```

[See the actual build configuration](https://github.com/z99wE/BloodKit/blob/main/examples/build-config.json) and [release configuration](https://github.com/z99wE/BloodKit/blob/main/examples/release-config.json).

Install the resulting `generated-demo/bloodkit-demo-0.1.0.tgz` in a separate Node project, then call the generated module:

```js
import { instantiate } from 'bloodkit-demo';

const api = await instantiate();
console.log(api.bk_add(20, 22));                    // 42
console.log(api.bk_byte_sum(Uint8Array.of(2, 3)));   // 5n
```

Generated packages include the Wasm, Node and browser ESM loaders, TypeScript declarations, a BloodKit manifest and supplied license. Consumers do not need the Blood compiler, a BloodKit runtime dependency or any paid API. Vite/Chromium and Node consumption are exercised in the real compiler CI.

Already compiled the Wasm yourself? Use `bloodkit pack config.json` instead of `build`. A pack configuration specifies `wasm`, `out`, `name`, `version`, `compilerVersion`, `exports` and `licenseFile` (plus optional `bindings`). Output directories must not already exist. Compiler version is declarative in `pack`; `build` checks the installed version.

For borrowed `[u8]` inputs, define explicit bindings, for example:

```json
{"bk_byte_sum":{"params":["bytes"],"result":"u64"}}
```

Pass this map as `bindings`. The generated wrapper accepts a `Uint8Array` and returns `bigint`; `utf8` accepts a string. The module must provide the expected allocator and memory exports and borrow only for the synchronous call. Buffers are copied (up to 16 MiB per call) and freed in a finally block. Signedness and memory ownership cannot be inferred from Wasm. Measure end-to-end performance for your workload.

## CLI and JavaScript API

| Command | Purpose |
| --- | --- |
| `bloodkit inspect module.wasm` | JSON list of raw function exports/signatures. |
| `bloodkit inspect --details module.wasm` | JSON import descriptors and export metadata. |
| `bloodkit release-check release.json` | Run npm candidate checks and emit the release passport. |
| `bloodkit abi-check old.json new.json` | Compare manifests or passports. |
| `bloodkit pack config.json` | Package an already compiled, supported import-free module. |
| `bloodkit build config.json` | Invoke the official Blood compiler and package its output. |
| `bloodkit verify package-directory` | Verify a BloodKit-generated module hash, ABI, declarations and loaders. |
| `bloodkit --help` | List commands. |

The library is also an ESM API with TypeScript declarations. For custom tooling:

```js
import { readFile } from 'node:fs/promises';
import { inspectModule } from '@viktosou/bloodkit';

const metadata = inspectModule(await readFile('module.wasm'));
console.log(metadata.imports, metadata.exports);
```

See the [public TypeScript API](https://github.com/z99wE/BloodKit/blob/main/src/index.d.ts) for `WasmImport`, `ModuleInspection`, `ReleaseOptions`, `ReleasePassport` and the other exported functions.

## Supported Wasm boundaries

| Capability | Inspection / opt-in release-check | Generated loaders / pack |
| --- | --- | --- |
| Import-free core Wasm | Yes | Supported scalar exports |
| Host function, table, memory, global, tag imports | Yes, supported encodings | No |
| i32/i64/f32/f64 | Yes | Yes |
| Common funcref/externref, SIMD v128, multi-result functions | Raw metadata | No |
| Typed references/GC, memory64/table64, unsupported custom encodings | Reject unsupported types/encodings | No |
| WASI or component-model runtime | Not provided | No |
| Semantic or security certification | No | No |

Engine feature support varies by Node version. Non-function exports are shown by detailed inspection, but the public export ABI fingerprint covers selected functions only. Host-import checking is not host provisioning or a runtime compatibility test. Use trusted packages and normal resource controls; validation can consume resources. See [Security policy](https://github.com/z99wE/BloodKit/blob/main/SECURITY.md).

## Evidence

**Results, not marketing benchmarks.** BloodKit 0.2.0 was tested on Node 20, 22 and 24: 13 automated tests on each version, all passing, plus the full official Blood compiler, installed-package, Vite/browser and release-lab integration jobs.

- [Hosted CI for the final 0.2.0 candidate](https://github.com/z99wE/BloodKit/actions/runs/52248157949)
- [Published-artifact inspection evidence and reproduction](https://github.com/z99wE/BloodKit/blob/main/docs/HOST-IMPORTS-EVIDENCE.md)
- [Independent Bloodframe ABI pilot, merged upstream](https://github.com/Bloodstride-Labs/bloodframe/pull/71) (the pilot used 0.1.2)

| Real public npm package tested | Inspection result | Opt-in release policy |
| --- | --- | --- |
| `@proseql/engine@0.16.0` | Both modules, 38 imports each | Pass |
| `svgplot-wasm@1.0.0` and `2.5.0` | Line engine, 34/35 imports | Pass |
| `@necpp-engine/wasm@0.11.0` | Both modules, 77/9 imports | Pass |
| `open-industries@0.3.0` / `0.3.1` | Four / two modules inspected | Checked modules failed generic license/type inclusion policy |
| `@grafeo-db/wasm` / `@grafeo-db/wasm-lite@0.6.4` | Both modules, 82 imports each | Failed generic license-file inclusion policy |
| `@its-not-rocket-science/ananke@0.5.4` | Three import-free modules | Inspected; see artifact evidence |

A failure above is a result of BloodKit's configured release policy, not a claim of legal noncompliance or application defects. These are third-party artifacts, not endorsements, and no third-party Wasm runtime was executed in the host-import smoke tests.

Try the independent [release lab](https://github.com/z99wE/BloodKit/blob/main/examples/adoption-lab/README.md) for two passing candidates and four deliberately blocked regressions:

```sh
git clone https://github.com/z99wE/BloodKit.git
cd BloodKit
npm --prefix examples/adoption-lab install --ignore-scripts --no-audit --no-fund --package-lock=false
npm --prefix examples/adoption-lab test
```

The lab uses a generic hand-encoded core Wasm fixture (not compiled Blood). [Open in Codespaces](https://codespaces.new/z99wE/BloodKit?quickstart=1); GitHub account quota applies. For the real Blood compiler example, the CI run retains installable package and compiled demo artifacts. The included benchmark compares equivalent outputs for a specific workload, not compiler-wide speed.

## Questions and troubleshooting

- **Do I need Blood?** No for inspection and release validation of already-built Wasm. Yes for `build` when compiling Blood source.
- **Host imports require allowImports: true?** Set that flag in the release-check configuration to use inspection-only mode. Keep your project's original JS glue.
- **Missing types or license?** Check the built package manifest, declared root types path, license filename and npm files allowlist. A generic policy may not suit every application package.
- **Unsupported Wasm encoding?** Check the [supported boundaries](#supported-wasm-boundaries) and Node version; report reproducible metadata for an unsupported case.
- **Can I publish my npm library with BloodKit?** BloodKit validates your candidate but does not publish it. Keep your existing manual or trusted publishing workflow.
- **Is this a replacement for wasm-pack, Emscripten, Vite or Blood?** No. BloodKit complements existing tools rather than replacing them.
- **Can I claim a matching ABI guarantees identical behavior?** No. Keep semantic tests, platform checks, provenance and exact-artifact hashing.

## Contribute

Read the [contribution and review policy](https://github.com/z99wE/BloodKit/blob/main/CONTRIBUTING.md) before proposing changes. Non-trivial changes require maintainer agreement and reproducible evidence; all paths are owned by @z99wE. If BloodKit helps your work, please [star the repository](https://github.com/z99wE/BloodKit).

[Share an integration result](https://github.com/z99wE/BloodKit/issues/new?template=adoption-test.yml) · [Issues](https://github.com/z99wE/BloodKit/issues) · [Changelog](https://github.com/z99wE/BloodKit/blob/main/CHANGELOG.md) · [Adoption and upstream plan](https://github.com/z99wE/BloodKit/blob/main/docs/ADOPTION.md)

For development, use Node 20+ and run `npm test`. For functional changes to the compiler integration, also run the real Blood compiler and browser checks described in CI. Include a minimal safe reproduction and expected vs. observed result; never upload credentials, private code or proprietary binaries.

Blood is developed by Anomaly, under the MIT license. BloodKit is independent and is not affiliated with or endorsed by Anomaly. See [Blood attribution](https://github.com/z99wE/BloodKit/blob/main/docs/ANOMALY-LICENSE.txt) and [third-party notices](https://github.com/z99wE/BloodKit/blob/main/docs/ANOMALY-THIRD-PARTY-NOTICES.md).

[MIT License](https://github.com/z99wE/BloodKit/blob/main/LICENSE) · [Sponsor development](https://github.com/sponsors/z99wE)
