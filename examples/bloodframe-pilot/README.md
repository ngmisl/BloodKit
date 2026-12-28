# Bloodframe ABI pilot — PR #61

This is an independent, read-only compatibility exercise in response to [Bloodframe issue #47](https://github.com/Bloodstride-Labs/bloodframe/issues/47). The upstream project is not affiliated with BloodKit. No changes to its source, release workflow, credentials, or published packages were made.

## Reproduce

Requires Node.js 20+ and a checkout of BloodKit. Download the two **checked-in compiled Blood binaries** from [PR #61](https://github.com/Bloodstride-Labs/bloodframe/pull/61), at these exact revisions, rather than trusting a mutable branch:

```sh
curl --fail --location --output base.wasm https://raw.githubusercontent.com/Bloodstride-Labs/bloodframe/2af0dafad1b4e5f3d67a45d7bbb393150cbeadba/web/bloodframe.wasm
curl --fail --location --output head.wasm https://raw.githubusercontent.com/Bloodstride-Labs/bloodframe/39a02b8e0a4d7c28c343c9f241eb11c9c4ceabc3/web/bloodframe.wasm
node examples/bloodframe-pilot/verify.mjs base.wasm head.wasm
```

The script checks SHA-256 and validates the binaries before parsing. It invokes the actual BloodKit CLI, isolates the public `bf_*` function exports, generates two local-only negative controls by altering the export section, validates each resulting module, checks the exact exit codes and diagnostic values, and deletes temporary files. It does not instantiate the modules, issue network requests, upload artifacts, or publish packages. The two curl commands above are optional, manual artifact acquisition; download the same files via GitHub if preferred.

## Measured results

Executed on Node v24.24.0 using BloodKit 0.1.2 source on December 28, 2026. The [actual JSON report](results.json) contains both revision IDs, four binary hashes, sizes, signatures, and complete CLI diagnostics.

| Candidate | Compatible | Removed | Changed | Added | Exit |
|---|---|---|---|---|---|
| Base | yes | — | — | — | 0 |
| PR head | yes | — | — | bf_profile | 0 |
| Remove bf_gather | no | bf_gather | — | bf_profile | 1 |
| Redirect bf_gather to six-parameter bf_profile function | no | — | bf_gather | bf_profile | 1 |

All four modules passed `WebAssembly.validate`. The base and head are 7,530 and 8,583 bytes. They were downloaded from GitHub, not rebuilt locally. The two intentionally altered files are fixtures, not upstream releases or evidence of an upstream defect. No third-party Wasm is redistributed in this repository.

Git blob hashes for the downloaded inputs: base `40da86ada785e4c5662b8ba9f47428e9b89fc35e`; head `bbb9d72531106194e9c07c0655898956a1a6b11a`. SHA-256 values are checked by the script and recorded in the report.

## Boundaries

The experiment measures raw exported function ABI compatibility only. It does not assert behavioral equivalence, safety of the code, pointer ownership, buffer layout, source-level types, JS wrapper correctness, end-to-end performance, or adoption. The public function names were explicitly scoped to `bf_*`; runtime and memory exports were not compared. Bloodframe's existing tests remain necessary. This is not a proposal to replace or compete with Bloodframe or official Blood tooling.

To adopt this check in an existing workflow, the maintainer can first use a read-only job that inspects already-built artifacts and rejects an incompatible manifest. Publishing permissions and credentials are unnecessary.
