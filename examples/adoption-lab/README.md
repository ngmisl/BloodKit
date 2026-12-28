# BloodKit release lab

Try the published BloodKit CLI against a small, independent Wasm npm package. No Blood compiler, paid API or publish credentials are required.

## Run

With Node.js 20+ and npm:

```sh
cd examples/adoption-lab
npm install --ignore-scripts --no-audit --no-fund --package-lock=false
npm test
```

From GitHub Codespaces, the lab dependency is installed during setup. Run `npm --prefix examples/adoption-lab test` in the terminal. Codespaces usage is subject to your GitHub account's quota.

The experiment creates temporary npm packages, executes their actual Wasm, runs the installed BloodKit CLI and asserts its exit status and JSON passport:

| Candidate | Expected result |
| --- | --- |
| Original release | Pass |
| Changed public integer signature | Block |
| Wasm omitted from the tarball | Block |
| Wasm size exceeds budget | Block |
| Compressed npm package exceeds budget | Block |
| Repaired candidate | Pass |

The fixture is hand-encoded generic **core Wasm**, not compiled Blood. See the main project's CI for a separate real Blood compiler integration. All candidates are deleted after the experiment; nothing is published. This is a correctness exercise, not a speed benchmark.

## Try your own package

Start with a locally built, trusted npm package. Configure a release passport with its real entry-point types, Wasm file and desired public scalar exports:

```json
{
  "directory": "./dist/pkg",
  "wasm": "module.wasm",
  "exports": ["add"],
  "maxWasmBytes": 65536,
  "maxPackageBytes": 131072
}
```

Replace each value to match your project's output. Save it as `release.json` in your project root and use:

```sh
npm install --save-dev --save-exact @viktosou/bloodkit@0.2.0
npx --no-install bloodkit release-check release.json
```

For later releases, save the previous passing JSON report outside the packaged directory and set `baseline` to that file's path. The existing action-v1.0.0 [GitHub Action](../../action.yml) checks import-free scalar packages only. In 0.2.0, set `"allowImports": true` for inspection-only checks of supported host-importing core Wasm (such as wasm-bindgen or Emscripten output). Use the pinned CLI in CI for that mode; do not generate replacement glue. BloodKit does not supply a host runtime, certify semantics, license compliance or security. See the [main README](../../README.md) for host-import configs, boundaries and the tested public npm artifact example.

## Give feedback

[Report a real integration or compatibility result](https://github.com/z99wE/BloodKit/issues/new?template=adoption-test.yml). We welcome both passes and failures; never upload private code, credentials or proprietary binaries.
