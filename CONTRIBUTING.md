# Contributing to BloodKit

BloodKit is a small, maintainer-controlled release-validation tool. We welcome evidence-backed fixes and useful improvements. A pull request is a proposal, not permission to change the published package. The maintainer may decline any change that adds unnecessary risk, scope or maintenance burden.

## Before opening a pull request

- Read the README, security policy and existing issues. For non-trivial code, architecture, API, ABI, dependency or feature changes, open an issue first and wait for maintainer agreement. Small documentation or narrowly scoped regression fixes can proceed directly.
- Provide a relevant prior contribution, a public project (earned stars may be useful context), or reproducible evidence of your ability to maintain the proposed code. New contributors are welcome when they provide strong evidence. Account popularity is not an authorization or security mechanism.
- If you genuinely find BloodKit useful, please [star it](https://github.com/z99wE/BloodKit). Stars are voluntary; never buy, exchange, automate or require stars in return for review, approval, merge or access.
- Make one focused change on a fork or topic branch. Do not combine refactors with bug fixes, introduce unrelated generated output or submit mass automated PRs.

## Evidence required

Use Node.js 20 or newer. Run:

```sh
npm test
npm pack --dry-run --ignore-scripts
```

For functional changes, add tests covering success and failure. Run the relevant real Blood compiler, installed CLI, Vite/browser, ABI and release-action checks in `.github/workflows/ci.yml`. Pin the compiler version and report the exact environment, commands and results. For changes affecting published output, install and test the packed candidate in a clean consumer. For baseline or budget changes, justify differences and show the old and new results. Do not invent benchmark, security or CI claims; mark unrun checks clearly.

Every PR must use the [pull request template](.github/pull_request_template.md). Submit original or appropriately licensed work under MIT; preserve applicable copyright notices. If you use AI tools, disclose their use, review every changed line, and own the correctness of the change. The maintainer may request additional evidence, corrections, or a smaller patch.

## Protected change categories

Obtain explicit maintainer agreement before changing any of the following:

- `src/`, public APIs, ABI manifests, generated bindings or runtime behavior.
- Package manifests, exports, dependency trees, install or publish scripts, and packaging rules.
- Workflows, GitHub Action definitions, CI permissions, test gates, release tags, provenance and artifacts.
- Governance files, CODEOWNERS, license, third-party notices and security policy.
- Binary artifacts, executable files, network access and compiler or toolchain downloads.

Keep zero runtime dependencies unless the maintainer explicitly approves an exception. No credential requests, embedded secrets, unreviewed binaries, undisclosed data collection, unnecessary network access, or self-serving promotional changes. Do not disable, weaken or bypass CI tests to obtain a passing status. Never submit exploit details publicly; use [SECURITY.md](SECURITY.md).

## Merge and release authority

Repository owner **@z99wE** is the designated code owner for every path. Only authorized maintainers may merge or publish. Review the final commit after subsequent pushes; use the exact passing CI run, resolve review conversations and verify the release candidate where applicable. Never run untrusted fork code in a privileged workflow or with publication credentials; use read-only PR workflows on isolated GitHub-hosted runners. Do not introduce `pull_request_target` workflows that execute fork code, persistent credentials or self-hosted execution without a separate trust review.

The owner must explicitly authorize each npm publication and Marketplace or GitHub release. A merged PR does not grant npm access or permission to publish. Keep publish credentials separate from PR jobs, use least privilege and strong account authentication. Maintain the npm package's explicit file allowlist.

Branch protection and repository permissions must be configured separately in GitHub settings; this document and CODEOWNERS alone cannot block a merge. Recommended controls: PR required on main, owner review, dismissal of stale reviews, passing package and Blood CI checks, resolved conversations, no force-pushes or deletions. With a sole maintainer, maintain a controlled owner-only emergency bypass to avoid self-review deadlock; document why it was necessary and run checks before release. Never treat a star, follower count, green CI alone, or contributor identity as proof of safe code.

## Responsible disclosure

Security reports are welcome regardless of contribution history or stars. Follow [SECURITY.md](SECURITY.md) and avoid public disclosure of sensitive details.
