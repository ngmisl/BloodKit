# Security policy

## Supported versions

BloodKit is pre-1.0. Security fixes target the latest published release and the main development branch. Older releases may not receive backports.

## Reporting a vulnerability

Please use [GitHub's private vulnerability reporting form](https://github.com/z99wE/BloodKit/security/advisories/new) if it is available. If private reporting is unavailable, open a minimal [issue](https://github.com/z99wE/BloodKit/issues/new) requesting a private communication channel. Do not include exploit details, secrets, personal data, or unpublished vulnerabilities in a public issue.

Include the BloodKit version, Node.js version and operating system, a description of the impact, and the smallest safe reproduction using your own or authorized artifacts. Please redact credentials and sensitive data.

We will review reports, coordinate disclosure with reporters, and publish mitigation or upgrade guidance when a fix is available. No response or fix time is guaranteed.

## Trust boundary

BloodKit works with compiled WebAssembly and npm packaging inputs. A passing ABI or release check does not establish that a module is safe to execute. Review the provenance of the compiler, Wasm, configuration, and dependencies before executing or publishing artifacts. The BloodKit CLI is not a malware scanner or sandbox.

Inspection and opt-in host-import release validation compile/validate Wasm metadata without instantiating or executing it. The engine and npm still process supplied data; use trusted inputs and normal resource controls. A passing report does not establish host behavior, semantic equivalence or executable safety.
