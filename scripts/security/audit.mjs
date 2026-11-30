import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const exceptionsFile = new URL('./audit-exceptions.json', import.meta.url)
const today = new Date().toISOString().slice(0, 10)
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages

const result = spawnSync('npm', ['audit', '--json'], { encoding: 'utf8' })
let report
try {
  report = JSON.parse(result.stdout)
} catch {
  throw new Error(`npm audit did not return JSON:\n${result.stderr}`)
}
if (!report.vulnerabilities)
  throw new Error(`npm audit failed:\n${result.stdout}\n${result.stderr}`)

function resolveFrom(dependentPath, name) {
  let base = dependentPath
  for (;;) {
    const candidate = `${base ? `${base}/` : ''}node_modules/${name}`
    if (lock[candidate]) return candidate
    if (!base) return undefined
    const index = base.lastIndexOf('/node_modules/')
    base = index === -1 ? '' : base.slice(0, index)
  }
}

function dependentsOf(path, name) {
  return Object.entries(lock)
    .filter(([dependentPath, entry]) => {
      const declared = {
        ...entry.dependencies,
        ...entry.optionalDependencies,
        ...entry.peerDependencies,
        ...(dependentPath === '' ? entry.devDependencies : {}),
      }
      return name in declared && resolveFrom(dependentPath, name) === path
    })
    .map(([dependentPath, entry]) =>
      dependentPath === ''
        ? '(root)'
        : `${dependentPath.split('node_modules/').pop()}@${entry.version}`
    )
    .sort()
}

const findings = []
for (const vulnerability of Object.values(report.vulnerabilities)) {
  for (const via of vulnerability.via) {
    if (typeof via === 'string') continue
    const id = via.url?.split('/').pop() ?? String(via.source)
    for (const path of vulnerability.nodes) {
      findings.push({
        id,
        package: via.name,
        severity: via.severity,
        range: via.range,
        title: via.title,
        path,
        version: lock[path]?.version,
        dependents: dependentsOf(path, via.name),
      })
    }
  }
}

const sameList = (a, b) =>
  a.length === b.length && a.every((item, index) => item === b[index])

const exceptions = JSON.parse(readFileSync(exceptionsFile, 'utf8'))
const used = new Set()
const failures = []

for (const finding of findings) {
  const label = `${finding.id} ${finding.package}@${finding.version} at ${finding.path} via ${finding.dependents.join(', ')} (${finding.severity}, vulnerable ${finding.range}): ${finding.title}`
  const index = exceptions.findIndex(
    (entry) =>
      entry.advisory === finding.id &&
      entry.package === finding.package &&
      entry.version === finding.version &&
      entry.path === finding.path &&
      sameList([...entry.dependents].sort(), finding.dependents)
  )
  const exception = exceptions[index]
  if (!exception) {
    failures.push(
      `${label}\n  no exception for this package, version, path and dependents`
    )
    continue
  }
  used.add(index)
  if (!exception.approval?.by || !exception.approval?.date)
    failures.push(`${label}\n  exception is not approved`)
  else if (exception.reviewBy < today)
    failures.push(`${label}\n  exception expired on ${exception.reviewBy}`)
  else {
    const message = `accepted ${label}; approved by ${exception.approval.by} on ${exception.approval.date}, review by ${exception.reviewBy}`
    console.log(message)
    if (process.env.GITHUB_ACTIONS)
      console.log(`::warning title=Accepted advisory ${finding.id}::${message}`)
  }
}

exceptions.forEach((exception, index) => {
  if (!used.has(index))
    failures.push(
      `stale exception ${exception.advisory} for ${exception.package}@${exception.version} at ${exception.path}\n  the advisory no longer matches this dependency; remove the exception`
    )
})

if (failures.length > 0) {
  console.error(`\n${failures.length} unresolved audit findings:\n`)
  console.error(failures.join('\n'))
  process.exit(1)
}

console.log(
  `npm audit: ${findings.length} findings, all covered by approved exceptions`
)
