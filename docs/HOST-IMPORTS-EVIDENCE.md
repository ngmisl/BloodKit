# Host-import inspection evidence

Release candidate: BloodKit 0.2.0. Tested on Linux, Node 24.24.0 and npm 11.21.3. These are published npm artifacts, not generated stand-ins. No third-party package lifecycle scripts, Wasm instances, or Wasm functions were executed. No source rebuild or semantic tests were performed.

## Published package inspection

Downloaded with `npm pack --ignore-scripts` and unpacked into separate directories. Function exports exclude memory, table and global exports. All 12 core modules inspected successfully.

| npm package/version | Wasm file | Bytes | Imports | Function exports |
| --- | --- | ---: | ---: | ---: |
| open-industries@0.3.0 | public/vendor/occt-import-js.wasm | 7,604,031 | 52 | 13 |
| open-industries@0.3.0 | node_modules/@mujoco/mujoco/mujoco.wasm | 5,915,142 | 168 | 21 |
| open-industries@0.3.0 | node_modules/@mujoco/mujoco/mt/mujoco.wasm | 5,892,769 | 179 | 31 |
| open-industries@0.3.0 | node_modules/@forma/runtime/pkg/forma_wasm_bg.wasm | 1,059,386 | 7 | 23 |
| @proseql/engine@0.16.0 | dist/browser-wasm/proseql_wasm_bg.wasm | 1,703,566 | 38 | 53 |
| @proseql/engine@0.16.0 | dist/wasm/proseql_wasm_bg.wasm | 1,703,566 | 38 | 53 |
| @necpp-engine/wasm@0.11.0 | dist/nec2pp.wasm | 949,115 | 77 | 118 |
| @necpp-engine/wasm@0.11.0 | dist/necpp-field-evaluator.wasm | 43,793 | 9 | 18 |
| svgplot-wasm@1.0.0 | line-engine.wasm | 525,984 | 34 | 8 |
| @its-not-rocket-science/ananke@0.5.4 | dist/as/injury.wasm | 1,078 | 0 | 8 |
| @its-not-rocket-science/ananke@0.5.4 | dist/as/push.wasm | 790 | 0 | 5 |
| @its-not-rocket-science/ananke@0.5.4 | dist/as/units.wasm | 928 | 0 | 23 |

## Opt-in release validation

Used `allowImports: true`, `exports: "all"`, 20,000,000 raw Wasm byte and 50,000,000 compressed package byte limits, with the default types requirement. This was a smoke-test inventory, not a recommended production ABI baseline or production size budget. The npm dry-run re-packs the extracted candidate; it does not establish the registry tarball's reproducibility.

| Package | Checked modules | Result |
| --- | --- | --- |
| ProseQL | both | Pass |
| SVGPlot | line engine | Pass |
| OpenIndustries | OCCT and Forma runtime | Failed license-file and declared-type inclusion policy |
| NECPP | both | Pass after recognizing the standard COPYING license filename |

The initial NECPP candidate incorrectly rejected its included COPYING file; the corrected checker passes both modules. The OpenIndustries failure messages describe BloodKit's configured checks on extracted npm artifacts; they are not assertions of license noncompliance. No claim is made about runtime behavior, provenance, or other project requirements.

## Reproduce one check

From a BloodKit checkout (Node 20+), on Linux/macOS:

```sh
repo="$PWD"
work="$(mktemp -d)"
cd "$work"
npm pack --ignore-scripts @proseql/engine@0.16.0
tar -xzf proseql-engine-0.16.0.tgz
node "$repo/src/cli.js" inspect --details package/dist/wasm/proseql_wasm_bg.wasm
cat > release.json <<'JSON'
{"directory":"package","wasm":"dist/wasm/proseql_wasm_bg.wasm","allowImports":true,"exports":"all","maxWasmBytes":20000000,"maxPackageBytes":50000000}
JSON
node "$repo/src/cli.js" release-check release.json
```

Repeat for the browser module or substitute one of the package paths above. Prefer named public function exports and project-specific budgets for real release gates. Only unpack trusted artifacts in temporary directories. The report does not test that the module can instantiate or that any host implements its required imports.

## Follow-up tests against newer published artifacts

The registry version of BloodKit 0.2.0 was subsequently installed in an empty project and its CLI used for the README quickstart. The verified registry package integrity matched the tested tarball. Additional host-import checks were performed on Linux / Node 24.24.0 / npm 11.21.3; none of the third-party Wasm modules or lifecycle scripts were executed.

| Package/version | Wasm file | Raw bytes | Imports | Function exports | Release policy |
| --- | --- | ---: | ---: | ---: | --- |
| svgplot-wasm@2.5.0 | line-engine.wasm | 827,860 | 35 | 8 | Pass |
| open-industries@0.3.1 | public/vendor/occt-import-js.wasm | 7,604,031 | 52 | 13 | Failed generic license/types inclusion policy |
| open-industries@0.3.1 | node_modules/@forma/runtime/pkg/forma_wasm_bg.wasm | 1,059,386 | 7 | 23 | Failed generic license/types inclusion policy |
| @grafeo-db/wasm@0.6.4 | grafeo_wasm_bg.wasm | 7,186,777 | 82 | 94 | Failed generic license-file inclusion policy |
| @grafeo-db/wasm-lite@0.6.4 | grafeo_wasm_bg.wasm | 4,881,508 | 82 | 58 | Failed generic license-file inclusion policy |

For SVGPlot 2.5.0, the npm dry-run package size was 825,181 bytes; both 1,000,000-byte limits passed. The Wasm SHA-256 was `fcbc1631fc1c2c3b09862b048ed3ee27964a78b45f4f6cff6d2c9581b9419ca4`. The two 0.3.1 OpenIndustries Wasm hashes matched their respective 0.3.0 binaries. Grafeo's manifests declared Apache-2.0 but the extracted tarballs did not include a recognized license filename; this is a checker-policy observation, not a legal finding.

These observations are tied to the exact tested package versions, not all versions or toolchains. They are not proof of runtime compatibility or adoption by the respective maintainers.
