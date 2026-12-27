# First real Blood build — 2026-12-27

[Successful GitHub Actions run](https://github.com/z99wE/BloodKit/actions/runs/52065319154), commit `95a0f0dd884f721501be02e3787d703493c4e29a`.

Official Blood 0.0.23 (`#304e45c1`, store vintage `#ce5d0f30`); Linux x64; Node v24.24.0. The workflow downloaded the official compiler release, verified its published SHA-256, installed Clang/LLD, checked the source, ran the Blood VM test and built a freestanding cdylib using the official compiler. Node 20/22/24 package jobs passed. Generated Wasm executed through the actual BloodKit-generated Node loader.

- Wasm binary: 2,614 bytes; SHA-256 `6f0c4e4a662593ee11fd966b8dc53ef228ade7e0774779c7881c857d3e73c745`.
- `bk_add(20,22)` -> 42; `bk_sum_range(1000)` -> 499500n.
- Benchmark: same exact BigInt results for varying 1000..1099 inputs; 1000 calls/sample; 2 warmups, 10 samples, alternating order, checksums validated.

| Implementation | Median ms per 1,000 calls |
| --- | ---: |
| Real Blood Wasm loop | 0.806532 |
| JavaScript BigInt loop | 26.8120685 |
| JavaScript closed form | 0.090569 |

The loop comparison is ~33.24× faster for this particular compiled Wasm example; the closed-form JS baseline is ~8.9× faster than the Wasm loop. These are **kernel** times, not installation, compilation, actual product-wide performance, or comparisons against all alternatives. No 100× claim. The full raw samples are in the linked workflow log. No API keys used.

Additional local checks after that run: clean offline npm tarball install and Node import passed; Vite 8.4.6 production build with generic Wasm fixture emitted a separate Wasm asset and selected the browser loader. This is build integration evidence, not browser runtime evidence. A real Blood Vite smoke test is included in the next CI run.

## Borrowed buffers and compiler orchestration

[Successful real Blood CI run](https://github.com/z99wE/BloodKit/actions/runs/52065927958) for commit `1e3f1ab4893c2c2415681f30839533a748a544bf`: all Node matrix jobs and the full Blood job passed. The compiled module was 2,969 bytes; the packaged interface accepted empty and nonempty byte arrays, including a 256 KiB buffer whose exact sum was `786432n`. The one-command compiler-to-package flow, package verification and ABI self-check passed; the generated npm package dry-run was 12.8 kB compressed with license notices. Vite 8.4.6 built the actual Blood artifact and selected the browser entry (browser execution still not tested). Median scalar-loop benchmark: Blood Wasm 0.7565055 ms, JS BigInt loop 20.077218 ms, JS closed-form 0.068863 ms per 1,000 calls. This is not a new buffer-performance claim.

Release passport tests (local) passed using a generic Wasm fixture authored independently of the compiler. They cover npm pack dry-run inclusion, type/license checks, Wasm budget and compatibility baseline. Full real-Blood passport CI runs on the next commit.
