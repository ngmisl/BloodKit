# Changelog

## 0.2.1 — 2026-12-28

- Rewrite the npm and GitHub onboarding guide around verified WebAssembly release checks, with a public registry quickstart and explicit host-import boundaries.
- Refresh package discovery metadata, configuration/CLI/API reference, artifact evidence, adoption lab documentation and CI examples.
- Documentation and metadata only; no runtime code changes.

## 0.2.0 — 2026-12-28

- Inspect host-importing core Wasm without instantiation, including imported function indices and common table, memory, global and tag descriptors.
- Add detailed CLI/API metadata and an opt-in v2 release passport with host-requirement fingerprints and conservative baseline checks.
- Keep generated loaders, verification and default release validation import-free. Preserve existing import-free manifests and comparison semantics.
- Recognize standard COPYING license files as well as LICENSE files in npm release validation.
- Add regression tests for imported/re-exported functions, non-scalar types, a trapping start function, import drift and release gates.

## 0.1.2 — 2026-12-28

- Add the runnable adoption lab demonstrating a passing Wasm npm release, four blocked release regressions, and a repaired release.
- Add GitHub Codespaces configuration and an integration-feedback issue template in the repository.
- Run the lab in CI against a packed BloodKit CLI.
- Refresh npm-facing documentation and release-validation keywords; use absolute GitHub links to the lab.
- No change to the CLI, runtime, supported Wasm ABI or public API.

The lab uses a generic hand-encoded Wasm fixture. Real Blood compiler integration remains covered separately in project CI.
