---
title: "BloodKit — WebAssembly release validation for npm, written for the Blood ecosystem"
description: "Checks whether a Wasm npm package contains the files it promises, stays within its size budget, and preserves public ABI signatures between releases. Machine-readable release passport, nonzero exit on failure."
tags: webassembly, npm, release, validation, bloodlang
---

# BloodKit — WebAssembly release validation for npm

Shipping a Wasm npm package means promising files, sizes and ABI signatures —
and hoping nothing silently changed between releases. **BloodKit** makes that a
check, not a hope: it inspects the compiled `.wasm`, verifies the promised files
exist, stays within a size budget, and diffs the public function signatures and
host-import requirements against the previous release. It emits a machine-readable
**release passport** and exits nonzero when a configured check fails.

![BloodKit workflow](https://raw.githubusercontent.com/z99wE/BloodKit/main/docs/assets/bloodkit-cinematic.gif)

## What it does

- `inspect` — file inventory, size budget, exported/imported symbols of any `.wasm`
- `abi-check` — public signature drift between releases
- `release-check` — full gate with a machine-readable passport
- Optional import-free Wasm packaging with JS loaders + TypeScript declarations
  for projects written in the [Blood](https://github.com/anomalyco/blood) language
- Works with existing Rust/wasm-bindgen, C++/Emscripten and other Wasm outputs —
  keep your toolchain, add BloodKit as the inspection and release gate
- GitHub Action for CI

## Quickstart

```sh
npm install --save-dev --save-exact @viktosou/bloodkit
npx --no-install bloodkit inspect --details path/to/module.wasm
```

## Properties

- MIT licensed · zero runtime dependencies · Node.js 20+
- No API key, paid service or publish credentials needed for checks
- Evidence and release-gate docs in `docs/` (EVIDENCE.md, RELEASE-GATE.md)

- Repo: https://github.com/z99wE/BloodKit
- npm: https://www.npmjs.com/package/@viktosou/bloodkit
