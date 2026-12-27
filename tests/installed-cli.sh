#!/usr/bin/env bash
set -euo pipefail
root=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm pack --ignore-scripts --pack-destination "$work" >/dev/null
mkdir "$work/consumer"
cd "$work/consumer"
npm init --yes >/dev/null
npm install --offline --no-audit --no-fund --ignore-scripts "$work"/viktosou-bloodkit-*.tgz
cli="$work/consumer/node_modules/.bin/bloodkit"
cd "$root"
"$cli" verify generated-demo
"$cli" release-check examples/release-config.json
cd generated-demo
npm pack --ignore-scripts --pack-destination "$work" >/dev/null
cd "$work/consumer"
npm install --offline --no-audit --no-fund --ignore-scripts "$work"/bloodkit-demo-*.tgz
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {instantiate} from 'bloodkit-demo';
const api = await instantiate();
const view = Uint8Array.of(100, 2, 3, 100).subarray(1, 3);
assert.equal(api.bk_byte_sum(view), 5n);
assert.equal(api.bk_sum_range(1000), 499500n);
console.log('Installed CLI verified the release and installed Blood consumer returned expected results.');
JS
