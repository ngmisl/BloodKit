<div align="center">

<img src="https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-logo.svg" alt="BLOODKIT segmented wordmark" width="560">

<h1>BloodKit — Blood to npm</h1>
<p><strong>Build. Check. Ship.</strong></p>
<p>Package Blood WebAssembly libraries for JavaScript and TypeScript. Catch ABI breaks before release.</p>

<p><a href="https://www.npmjs.com/package/@viktosou/bloodkit"><strong>npm package</strong></a> · <a href="#get-started">Install</a> · <a href="#how-bloodkit-works">Architecture</a> · <a href="#packer-neutral-release-passport">Release passport</a> · <a href="https://github.com/z99wE/BloodKit/actions/runs/52134697753">Verified CI</a></p>
</div>

![BloodKit cinematic split screen: manually assembled release files on the left, validated npm package on the right.](https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-cinematic.gif)

<p align="center"><strong>One library. Two release workflows.</strong><br>Illustrated comparison · <a href="https://github.com/z99wE/BloodKit/actions/runs/52134697753">verified Blood compiler and browser CI evidence</a></p>

BloodKit is an independent, dependency-free CLI for packaging freestanding Blood WebAssembly (Wasm) libraries for Node.js and browsers, generating JavaScript loaders and TypeScript declarations, and validating npm release artifacts. Its packer-neutral release passport checks shipped files, public ABI compatibility and size budgets before publication. The opt-in inspection-only mode also supports host-importing core Wasm from other toolchains, including wasm-bindgen and Emscripten.

[![npm release](https://img.shields.io/npm/v/@viktosou/bloodkit?label=npm&style=flat-square&color=9e3144)](https://www.npmjs.com/package/@viktosou/bloodkit) · [MIT License](https://github.com/z99wE/BloodKit/blob/main/LICENSE) · [Sponsor](https://github.com/sponsors/z99wE)

## Get started

Requires Node.js 20 or later. Install as a development dependency:

```sh
npm install --save-dev @viktosou/bloodkit
npx --no-install bloodkit --help
```

## Try BloodKit on a real npm release workflow

[Open in GitHub Codespaces](https://codespaces.new/z99wE/BloodKit?quickstart=1) or run the [interactive release lab](https://github.com/z99wE/BloodKit/blob/main/examples/adoption-lab/README.md) locally. It installs the published CLI and checks actual npm package candidates: a clean release, four intentionally introduced regressions, and a repaired release. No compiler, account token or publishing step is needed locally.

```sh
npm --prefix examples/adoption-lab install --ignore-scripts --no-audit --no-fund --package-lock=false
npm --prefix examples/adoption-lab test
```

The lab uses a generic core Wasm fixture so developers can test release validation independently of Blood. It is not a compiled Blood benchmark. Bring your own supported npm artifact and [share your results](https://github.com/z99wE/BloodKit/issues/new?template=adoption-test.yml).

## GitHub Action — BloodKit Wasm Release Check

Run the release passport automatically on a Linux GitHub Actions runner. It works with existing npm packaging or binding tools, and **does not publish anything**. The action installs the integrity-pinned BloodKit CLI from npm, performs the check without running lifecycle scripts, and fails the job when the release contract fails.

After your build step produces the npm package and a [release config](https://github.com/z99wE/BloodKit/blob/main/examples/release-config.json), add:

```yaml
- name: Validate the Wasm npm release
  id: bloodkit
  uses: z99wE/BloodKit@action-v1.0.0
  with:
    config: examples/release-config.json

- name: Upload release passport
  if: always() && steps.bloodkit.outputs.report-path != ''
  uses: actions/upload-artifact@v4
  with:
    name: bloodkit-release-passport
    path: ${{ steps.bloodkit.outputs.report-path }}
```

| Input | Required | Description |
| --- | --- | --- |
| `config` | Yes | Relative JSON release-check configuration path. |
| `working-directory` | No | Directory inside the checked-out workspace (default `.`). Configuration paths are resolved from here. |

Outputs: `passed`, `report-path`, `abi-sha256`, `wasm-bytes`, `package-bytes`. The runner must have npm available. An ordinary Ubuntu runner works; use the standalone CLI for other platforms. No API token, compiler download, or publishing permissions are required by the action. Build your package first, use a reviewed config, and pin the action's release tag or commit SHA. The action checks packaging and ABI, not semantic compatibility or overall application security.

## Developer walkthrough

<table>
  <thead>
    <tr><th align="left">BloodKit workflow</th><th align="left">What it delivers</th></tr>
  </thead>
  <tbody>
    <tr>
      <td width="65%"><img src="https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-demo.gif" width="640" alt="Animated demo showing Blood compilation, npm packaging, ABI validation and JavaScript execution."></td>
      <td valign="top">
        <strong>Compile</strong> — use the official Blood compiler.<br>
        <strong>Package</strong> — generate Wasm, JS and TypeScript declarations.<br>
        <strong>Check</strong> — validate ABI, file inclusion and size budgets.<br>
        <strong>Use</strong> — import the generated library in Node or a browser.<br><br>
        <a href="https://github.com/z99wE/BloodKit/actions/runs/52134697753">See actual CI evidence</a>
      </td>
    </tr>
  </tbody>
</table>

### Manual packaging vs. BloodKit

| Without a release toolkit | With BloodKit |
| --- | --- |
| Assemble JavaScript loaders and type declarations yourself | Generate supported loaders and declarations with one config |
| Manually inspect npm tarball contents | Check actual included files with the release passport |
| Track exported Wasm signatures by hand | Compare public ABI signatures against a saved baseline |
| Manually review artifact sizes | Enforce configured Wasm and package byte budgets |
| Write independent checks for every release | Use one JSON report and exit status in CI |

Neither workflow requires replacing the official compiler. Generated libraries have no mandatory BloodKit runtime dependency.

*Illustrated workflow based on the successful [real Blood compiler and browser CI run](https://github.com/z99wE/BloodKit/actions/runs/52134697753), not a timed benchmark. The example produced a 2,969-byte Wasm module, returned 42 from addition, and passed the release check.*

## How BloodKit works

```mermaid
flowchart LR
    A["Blood source"] --> B["Official Blood compiler"]
    B --> C["Freestanding Wasm"]
    C --> D["BloodKit pack / build"]
    D --> E["npm package: Wasm + JS + types"]
    E --> F["Node.js"]
    E --> G["Browser / Vite"]
    E --> H["BloodKit release passport"]
    I["Previous ABI baseline"] --> H
    H --> J{"Checks pass?"}
    J -->|Yes| K["Ready for manual npm publish"]
    J -->|No| L["Fix or review breaking change"]
```

## What does BloodKit do?

| Capability | Benefit |
| --- | --- |
| Blood-to-npm packaging | Ship compiled Wasm with JavaScript ES module loaders and TypeScript declarations. |
| WebAssembly ABI validation | Detect removed or changed exported signatures against a saved baseline. |
| Packer-neutral release passport | Verify tarball files, license, declarations, Wasm and compressed size budgets even for packages built by other tools. |
| Node.js and browser integration | Generated packages run in Node and work with Vite's Wasm asset handling; no required BloodKit runtime dependency. |
| CI integration | Use exit codes and JSON reports to block unintended release regressions. |

```mermaid
flowchart TD
    A["Candidate npm package"] --> D["release-check"]
    B["Previous passport (optional)"] --> D
    C["Wasm and package byte budgets"] --> D
    D --> E["Check files and types"]
    D --> F["Check ABI and Wasm bytes"]
    D --> G["Check npm tarball size"]
    E --> H["JSON report + exit status"]
    F --> H
    G --> H
    H --> I["CI release decision"]
```

## Frequently asked questions

### Do users need the Blood compiler?

Authors compiling source need the official Blood toolchain. JavaScript consumers install the generated npm package, which contains compiled Wasm and loader code. BloodKit does not replace the compiler or ship a compiler.

### Can I use another binding generator?

Yes. Run `bloodkit release-check release.json` on a supported package, even if another tool generated its bindings. The CLI emits a JSON report and exit status that can be used in CI.

### Is BloodKit an official Blood package?

No. BloodKit is an independent MIT-licensed community integration. Blood is developed by Anomaly. BloodKit is not affiliated with or endorsed by Anomaly.

## Quick start from the source checkout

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

Run `node src/cli.js pack config.json` and `cd my-library && npm pack` (does not publish). Include all applicable notices in the supplied license file; the compiler version is declarative, not automatically proven. Consumers install the generated tarball and use `const api = await instantiate(); api.bk_add(20,22)` after importing `instantiate` from their package. Node entry loads filesystem bytes; browser entry uses `fetch(new URL(..., import.meta.url))`, an established asset pattern for Vite. Vite 8.4.6 successfully built the generic Wasm fixture and emitted a separate Wasm asset. Run `node tests/vite-smoke.js` to reproduce (downloads Vite into a temporary project); the CI browser test also executes the compiled Blood example in Chromium. No Vite-specific plugin is needed yet.

## Packer-neutral release passport

`node src/cli.js release-check examples/release-config.json` checks a package regardless of how its JS glue was made: actual npm dry-run file inclusion, declared types, license file, Wasm and compressed package size budgets, Wasm hash and public ABI compatibility against an optional previous passport. It does not run lifecycle scripts, install, execute or publish the package. It is a check, not a security audit or proof of semantic compatibility. Upstream binding suggestions and the existing `vite-plugin-blood` project overlap with our optional glue; use whichever binding tool suits the project and keep BloodKit as the release gate.

## Inspect host-importing WebAssembly (0.2.0)

Use BloodKit as a release checker for an existing npm package, including core Wasm built with wasm-bindgen, Emscripten or another toolchain. Keep the project's own JavaScript glue and runtime.

```sh
bloodkit inspect --details path/to/module.wasm
bloodkit release-check release.json > passport.json
```

Example `release.json` (run from the package root):

```json
{
  "directory": ".",
  "wasm": "dist/module.wasm",
  "allowImports": true,
  "exports": ["public_function"],
  "maxWasmBytes": 2000000,
  "maxPackageBytes": 3000000
}
```

Replace the path, names and budgets with your project's actual contract. For an exploration-only inventory, use `"exports": "all"`; production baselines should select the intended stable function exports. Add `"baseline": "previous-passport.json"` to compare against a trusted previous release. The opt-in v2 passport records all host import descriptors and an order-independent `importsSha256`, alongside the function-export ABI fingerprint and file/size checks. Newly required or changed imports fail compatibility; removed imports and added function exports are allowed. Changes to imported memory/table limits are conservatively treated as incompatible. Exported non-function names/kinds appear in `inspect --details` but are not part of the public function ABI fingerprint.

The inspector validates the binary using the host WebAssembly engine and reads function imports, tables, memories, globals and tags, including common reference/SIMD value types and multi-result function signatures. It never instantiates the binary, calls a host function, or runs a start function. Unsupported GC/typed-reference, memory64/table64, custom page-size or other unsupported encodings fail rather than guessing. Engine features vary by Node version; this is not a semantic compatibility, security or reproducibility proof. See the [published-artifact inspection evidence](https://github.com/z99wE/BloodKit/blob/main/docs/HOST-IMPORTS-EVIDENCE.md) for real npm package results and reproduction commands.

`pack`, `build`, `verify` and generated bindings remain import-free and scalar-only. A default release-check still rejects host imports; the new mode must be enabled explicitly. The published Marketplace action tag `action-v1.0.0` remains pinned to its existing CLI; use the 0.2.0 CLI for this new mode after release.

## One-command build and release checks

With the official Blood compiler installed, use `node src/cli.js build examples/build-config.json` to type-check, compile and package without hand-writing JS glue. The compiler version must match the config. This delegates to the official compiler, not a replacement. Output directories must not exist already. `node src/cli.js verify generated-demo` verifies Wasm bytes, ABI fingerprint and generated declarations; it is an integrity/consistency check, not cryptographic provenance or an audit of the whole package. `node src/cli.js abi-check old/bloodkit.json generated-demo/bloodkit.json` fails on a removed or changed public signature. It is useful as a CI release gate.

## Borrowed buffers and signedness

An explicit `bindings` map in the config maps a Blood `[u8]` argument to `bytes` (`Uint8Array`) or `utf8` (`string`). BloodKit verifies the flattened Wasm signature and allocator/memory exports, allocates and copies up to 16 MiB per call, refreshes views after allocations and frees temporary memory in a `finally` block. The Blood function must borrow only for the duration of the synchronous call. These wrappers have cost; benchmark end-to-end before claiming speed.

```json
{"bk_byte_sum":{"params":["bytes"],"result":"u64"}}
```

Pass this as `bindings`. The generated `.d.ts` declares `bk_byte_sum(arg0: Uint8Array): bigint`. Explicit `u32` and `u64` options validate input ranges and reinterpret unsigned return values. Without a binding, the low-level scalar interface stays unchanged. Signedness and ownership cannot be inferred from Wasm alone.

## Boundary

Generated packages support only import-free core Wasm modules with ordinary scalar exports (i32, i64, f32, f64, zero/one result) and the explicitly declared borrowed-byte-slice convention are supported. Generated bindings do not support borrowed outputs, arbitrary pointers, mutable output buffers, native ABI, WASI, host imports, async functions or automatic source type inference. Inspection-only support does not provide a WASI or host runtime. Explicitly select exported public functions; runtime internals are not exposed by default. Only package trusted code; executing arbitrary Wasm can use unbounded CPU/memory. New instances share a compiled module but not mutable instance state.

## Evidence

`npm test` validates binary signature extraction and generated package execution using a clearly labelled generic Wasm fixture. `npm run demo` and `npm run bench` require an actual built `demo.wasm`; no synthetic fallback. The benchmark compares identical exact outputs using a JavaScript loop and a faster closed-form algorithm; results are environment-specific and not a compiler-wide claim.

## Ecosystem and attribution

Blood is developed by Anomaly, licensed MIT. This is an independent project, not endorsed by Anomaly. See [Anomaly's license](https://github.com/z99wE/BloodKit/blob/main/docs/ANOMALY-LICENSE.txt), [third-party notices](https://github.com/z99wE/BloodKit/blob/main/docs/ANOMALY-THIRD-PARTY-NOTICES.md), and [research](https://github.com/z99wE/BloodKit/blob/main/docs/ROADMAP.md). BloodKit's original integration code is MIT licensed. Do not publish before owner approval and real compiler/browser CI verification. See [adoption and upstream plan](https://github.com/z99wE/BloodKit/blob/main/docs/ADOPTION.md).

## Install a tested build from CI

Open the successful GitHub Actions run for the revision you want. Download and unzip **bloodkit-installable-packages**. It contains the CLI and an example library built with Blood. In a Node 20+ project, install them from your extracted directory:

```sh
npm install --save-dev ./viktosou-bloodkit-0.1.0.tgz
npm install ./bloodkit-demo-0.1.0.tgz
npx --no-install bloodkit --help
node --input-type=module -e "import {instantiate} from 'bloodkit-demo'; console.log((await instantiate()).bk_byte_sum(Uint8Array.of(2,3)))"
```

The example returns `5n`. Consumers only need Node. Library authors using the build command also need the configured Blood compiler, Clang, and the Wasm linker. Verify generated loaders with the same BloodKit revision that packaged them. The browser integration test serves a Vite production build over localhost and checks its result in Chromium.
