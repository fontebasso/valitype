import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'

const [tarball, version, repository] = process.argv.slice(2)
if (!tarball || !version || !repository)
  throw new Error(
    'Usage: node scripts/package/prepublish.mjs <tarball> <version> <owner/repo>'
  )

const MIN_NPM = [11, 5, 1]

const manifest = JSON.parse(
  execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], {
    encoding: 'utf8',
  })
)
assert.equal(manifest.name, 'valitype', 'package name')
assert.equal(manifest.version, version, 'package version must match the tag')
assert.notEqual(manifest.private, true, 'package must not be private')
assert.equal(manifest.dependencies, undefined, 'no runtime dependencies')
assert.equal(
  manifest.repository?.url,
  `git+https://github.com/${repository}.git`,
  'repository.url must match the repository that runs the workflow'
)

const npmVersion = execFileSync('npm', ['--version'], { encoding: 'utf8' })
  .trim()
  .split('.')
  .map(Number)
const npmSupported =
  npmVersion[0] !== MIN_NPM[0]
    ? npmVersion[0] > MIN_NPM[0]
    : npmVersion[1] !== MIN_NPM[1]
      ? npmVersion[1] > MIN_NPM[1]
      : npmVersion[2] >= MIN_NPM[2]
assert.ok(
  npmSupported,
  `Trusted Publishing requires npm ${MIN_NPM.join('.')} or later, found ${npmVersion.join('.')}`
)

const published = spawnSync(
  'npm',
  ['view', `${manifest.name}@${version}`, 'version'],
  { encoding: 'utf8' }
)
assert.notEqual(
  published.status,
  0,
  `${manifest.name}@${version} is already published`
)
assert.match(
  published.stderr,
  /E404/,
  `could not confirm that ${manifest.name}@${version} is unpublished:\n${published.stderr}`
)

console.log(
  `${manifest.name}@${version}: manifest, npm ${npmVersion.join('.')} and registry checks passed`
)
