# Release gates

## Current status

The current implementations are **JavaScript reference prototypes**, not Blood-powered libraries. The compiler cannot be exercised through the GitHub connector. Three local test suites passed in the working environment; CI results are not yet available.

## Priority milestones

1. On a supported machine install Blood and read the official skill: https://github.com/anomalyco/blood/blob/dev/skills/blood/SKILL.md
2. Compile a minimal real Blood project; pin the compiler version.
3. Implement Blood CSV or glob matching using native ABI or WebAssembly, following the official FFI guide.
4. Differential-test the Blood implementation against JavaScript reference and established alternatives.
5. Check npm scope/name availability; obtain permission/ownership, verify licences, test tarball installs.
6. Add GitHub Actions matrices for appropriate supported platforms.
7. Make Vite/TypeScript/MCP integrations optional only when useful; avoid fake download inflation.
8. Publish performance results with methodology and reproducible commands.
9. Publish only with explicit user approval.

## Backlog

BloodGlob, BloodYAML, BloodMD and BloodZip require implementation and tests.

No paid API is required. Blood is pre-alpha and may change its compiler, ABI and package ecosystem.
