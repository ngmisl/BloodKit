# BloodKit

**Experimental zero-dependency JavaScript utilities. Native Blood backend is planned, not yet integrated.**

BloodKit aims to become a toolkit of small Blood-powered libraries for JavaScript and TypeScript. The initial foundation is a set of honest, tested JavaScript reference implementations to compare future Blood backends against.

## Current implementations

| Package | Status | API |
|---|---|---|
| `@bloodkit/csv` | Tested JavaScript prototype | `parseCSV`, `stringifyCSV` |
| `@bloodkit/match` | Tested JavaScript prototype | `isMatch`, `globToRegExp`, `filter` |
| `@bloodkit/diff` | Tested JavaScript prototype | `diffLines` |
| Glob, YAML, Markdown, ZIP | Not implemented | Backlog |

## Development

```sh
npm install
npm test
npm run demo
npm run bench
```

Node.js 20+; no paid APIs. Each implemented package has TypeScript declarations.

## Honest performance policy

No native or speed claims until the Blood compiler has produced an actual working native or WebAssembly backend and equivalent workloads have been benchmarked. Do not publish unimplemented packages. See docs/ROADMAP.md.

MIT. Not affiliated with the Blood language maintainers.
