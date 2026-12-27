# Adoption and upstream collaboration

## Positioning

BloodKit is an independent Blood-to-npm distribution and interface compatibility tool. Use Anomaly's official compiler and packages; no fork, compiler replacement, package registry, editor, or standard-library clone. It makes JavaScript consumers independent of the compiler and gives Blood maintainers a repeatable release contract.

Research (27 December 2026): official README, package directory, FFI guide and release documentation; GitHub repository searches for `blood wasm packager`, `blood bindings anomalyco`, `blood wasm anomalyco npm`, and `blood language wasm bindings`; npm registry and indexed web queries. Adjacent projects: `@sigmasd/blood-wasm` exposes a compiler in browsers; [kekkijyutsu](https://github.com/Allianaab2m/kekkijyutsu) provides Blood Wasm/component/WIT tooling; [urim-search](https://github.com/dpshde/urim-search) publishes application-specific multi-language bindings. Neither inspected README describes this exact combination of compiler orchestration, standalone npm distribution, explicit borrowed-buffer adapters, ABI drift checks and install verification. Live npm search also surfaced `blood-vite` (an unofficial Vite fork), `@farming-labs/polyroute` (polyglot web routing), `@dprint/blood` (formatter Wasm), and `blood-anything` (rewrite tooling). We do not implement a bundler, formatter, router or automatic rewrite agent. Direct issue search found [#2096](https://github.com/anomalyco/blood/issues/2096), [#2984](https://github.com/anomalyco/blood/issues/2984), and [#8246](https://github.com/anomalyco/blood/issues/8246): community proposals for generated JS/TS slice bindings, WIT/JCO, and native Node addons. The #2096 discussion links [vite-plugin-blood](https://github.com/blazee5/vite-plugin-blood), an existing direct binding-generation integration. We will not compete on binding generation; the current optional fallback is only for examples or non-Vite consumers, and can be replaced by upstream output. The differentiator is a packer-neutral release passport (actual npm tarball inclusion, byte budgets, ABI compatibility and checksums), independent of how bindings are produced. Other-language tools (e.g., wasm-pack) overlap at a conceptual level; not a global first claim. Unindexed repositories and private upstream plans cannot be ruled out.

## Upstream route

[Blood's README](https://github.com/anomalyco/blood#issues-and-license) says outside PRs are not currently accepted and ideas are welcome via issues. Do not open an unsolicited PR. Once the repository is public, tests are green, the package is available, and documentation is current, submit one concise idea issue **only after owner approval**. Ask whether a community integration link or an example is welcome; ask maintainers whether this overlaps their planned roadmap. A maintainer-approved link is preferable to vendoring or forcing a dependency. No affiliation or endorsement implied.

Draft (not submitted):

> BloodKit: independent Blood-to-npm interop and release contract
>
> I've built a small MIT-licensed community tool that checks npm release artifacts against their documented freestanding Blood Wasm ABI, detects compatibility drift, validates included Wasm/types/licenses, and enforces artifact byte budgets. It works independently of which binding generator produces the package; optional standalone packaging demonstrates the workflow. I've seen #2096 and vite-plugin-blood and do not intend to compete with official binding generation. It ships no compiler and generated libraries have no mandatory BloodKit runtime dependency. CI compiles real Blood code and tests the generated packages. If this is useful and not already planned upstream, would a link to the example/repository be welcome in community resources? Happy to adjust based on your guidance; I understand outside PRs aren't currently accepted.
>
> Repo: https://github.com/z99wE/BloodKit (make public only after owner approval).

## Legitimate npm adoption

1. One package, meaningful functionality, no network calls at runtime, and no dependency stuffing. Publish after explicit approval. An independent tool is more useful than a forced dependency.
2. Provide one tested configuration and a small example for every supported framework. Use Vite, Node and GitHub Actions first; only claim Deno/Bun/Workers when tested. Public template repositories and a reusable CI job make updates/installations repeatable.
3. Contact maintainers of genuinely relevant public Blood libraries (e.g., ones shipping their own JS glue) individually with an example showing reduced packaging work. Offer a PR to third-party repos only with their contribution policy and maintainer consent.
4. Track downloads, dependents and reproducible successful examples, not artificial installations. No promise of downloads or upstream acceptance.

## Example GitHub workflow for adopters (after npm release)

Install the official Blood toolchain with its checksum-verified installer, then install BloodKit as a pinned dev dependency. In CI use the package-lock and run:

```sh
npm ci
npx --no-install bloodkit build bloodkit.config.json
npx --no-install bloodkit verify generated-package
npx --no-install bloodkit release-check release.config.json
npx --no-install bloodkit abi-check api-baseline.json generated-package/bloodkit.json
(cd generated-package && npm pack --dry-run)
```

Keep the ABI baseline from the last released version in source control; when deliberately changing breaking APIs, review the diff and bump the package version. `abi-check` reports removals, changes and additions, not semantic equivalence of implementations. It does not publish anything.
