import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

// Pin the exact published, CI-verified CLI tarball. No arbitrary package specs.
const PACKAGE = '@viktosou/bloodkit@0.1.1';
const SHA256 = '756075178d9209738f004afd8a392710ee25667105c6cb0fc223720c528279ab';
const REGISTRY = 'https://registry.npmjs.org/';
const MAX_OUTPUT = 16 * 1024 * 1024;
const TIMEOUT = 120_000;

function within(root, value, base = root) {
  if (typeof value !== 'string' || !value.trim() || isAbsolute(value)) {
    throw new Error('Expected a non-empty relative path');
  }
  const resolved = realpathSync(resolve(base, value));
  const rel = relative(root, resolved);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) {
    throw new Error('Path must stay inside the checked-out workspace');
  }
  return resolved;
}
function output(name, value) {
  if (value === undefined) return;
  const text = String(value);
  if (/[\r\n]/.test(text)) throw new Error('Unexpected multiline action output');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, name + '=' + text + '\n');
}
function summary(report) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const body = [
    '### BloodKit release passport',
    '',
    report.passed ? '**Passed**' : '**Failed**',
    '',
    '| Check | Measured value |',
    '| --- | ---: |',
    '| Wasm bytes | ' + report.wasm.bytes + ' |',
    '| Compressed npm bytes | ' + report.package.packedBytes + ' |',
    '| ABI fingerprint | `' + report.abiSha256 + '` |',
    '',
    'The release check validates supported ABI signatures and package files; it is not a security or semantic-equivalence audit.',
    '',
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
}
function parseReport(stdout) {
  const report = JSON.parse(stdout);
  if (report.format !== 'bloodkit-release-1' || typeof report.passed !== 'boolean' ||
      !Number.isSafeInteger(report.wasm?.bytes) || !Number.isSafeInteger(report.package?.packedBytes) ||
      !/^[a-f0-9]{64}$/.test(report.abiSha256) || !Array.isArray(report.errors)) {
    throw new Error('Unexpected BloodKit release passport');
  }
  return report;
}
function npm(args, cwd, extraEnv = {}) {
  return execFileSync('npm', args, {
    cwd, env: { ...process.env, ...extraEnv }, encoding: 'utf8',
    maxBuffer: MAX_OUTPUT, timeout: TIMEOUT,
  });
}

let temp;
try {
  if (process.platform !== 'linux') throw new Error('This release supports Linux GitHub Actions runners; use BloodKit CLI elsewhere.');
  const workspace = realpathSync(process.env.GITHUB_WORKSPACE || process.cwd());
  const cwd = within(workspace, process.env['INPUT_WORKING-DIRECTORY'] || '.');
  const config = within(workspace, process.env.INPUT_CONFIG, cwd);
  const settings = JSON.parse(readFileSync(config, 'utf8'));
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('Config must be a JSON object');
  within(workspace, settings.directory, cwd);
  if (settings.baseline !== undefined) within(workspace, settings.baseline, cwd);

  const runnerTemp = realpathSync(process.env.RUNNER_TEMP || '/tmp');
  temp = mkdtempSync(join(runnerTemp, 'bloodkit-action-'));
  const install = join(temp, 'install');
  mkdirSync(install);
  const userconfig = join(temp, 'npmrc');
  writeFileSync(userconfig, '');
  // Fetch only pinned public content; no lifecycle scripts or dependency installs.
  const npmEnv = { npm_config_userconfig: userconfig, npm_config_registry: REGISTRY, npm_config_ignore_scripts: 'true' };
  const packed = JSON.parse(npm(['pack', PACKAGE, '--json', '--ignore-scripts', '--registry=' + REGISTRY, '--pack-destination', temp], temp, npmEnv));
  const file = packed[0]?.filename;
  if (file !== 'viktosou-bloodkit-0.1.1.tgz') throw new Error('Unexpected BloodKit npm tarball name');
  const tarball = join(temp, file);
  if (createHash('sha256').update(readFileSync(tarball)).digest('hex') !== SHA256) {
    throw new Error('BloodKit npm tarball failed the published SHA-256 integrity check');
  }
  npm(['install', '--prefix', install, '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', tarball], temp, npmEnv);

  const cli = join(install, 'node_modules', '@viktosou', 'bloodkit', 'src', 'cli.js');
  const result = spawnSync(process.execPath, [cli, 'release-check', config], {
    cwd, env: process.env, encoding: 'utf8', maxBuffer: MAX_OUTPUT, timeout: TIMEOUT,
  });
  if (result.error) throw result.error;
  if (!result.stdout?.trim()) throw new Error('BloodKit release-check failed: ' + String(result.stderr || '').trim().slice(0, 1800));
  const report = parseReport(result.stdout);
  const reportPath = join(temp, 'release-passport.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  output('report-path', reportPath);
  output('passed', report.passed);
  output('abi-sha256', report.abiSha256);
  output('wasm-bytes', report.wasm.bytes);
  output('package-bytes', report.package.packedBytes);
  summary(report);
  console.log('BloodKit release passport: ' + (report.passed ? 'passed' : 'failed'));
  console.log('Report: ' + reportPath);
  if (!report.passed || result.status !== 0) {
    for (const message of report.errors) console.error(String(message).replace(/[\r\n]/g, ' '));
    process.exitCode = 1;
  }
} catch (error) {
  output('passed', false);
  console.error('BloodKit action: ' + String(error.message).replace(/[\r\n]/g, ' '));
  process.exitCode = 1;
} finally {
  // Keep the report for upload-artifact or downstream steps; remove temporary CLI installation.
  if (temp) {
    rmSync(join(temp, 'install'), { recursive: true, force: true });
    rmSync(join(temp, 'viktosou-bloodkit-0.1.1.tgz'), { force: true });
    rmSync(join(temp, 'npmrc'), { force: true });
  }
}
