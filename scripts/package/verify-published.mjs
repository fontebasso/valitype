import { execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const [spec, expectedIntegrity] = process.argv.slice(2)
if (!spec || !expectedIntegrity)
  throw new Error(
    'Usage: node scripts/package/verify-published.mjs <name@version> <integrity>'
  )

const attempts = Number(process.env.VERIFY_ATTEMPTS ?? 10)
const delayMs = Number(process.env.VERIFY_DELAY_MS ?? 15000)

function readDist() {
  try {
    const output = execFileSync('npm', ['view', spec, 'dist', '--json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return output.trim() ? JSON.parse(output) : undefined
  } catch {
    return undefined
  }
}

for (let attempt = 1; attempt <= attempts; attempt++) {
  const dist = readDist()
  if (dist) {
    if (dist.integrity !== expectedIntegrity)
      throw new Error(
        `${spec} integrity ${dist.integrity} does not match the validated artifact ${expectedIntegrity}`
      )
    const provenance = dist.attestations?.provenance?.predicateType
    if (!provenance)
      throw new Error(`${spec} was published without a provenance attestation`)
    console.log(
      `${spec}: integrity matches the validated artifact; provenance ${provenance}`
    )
    process.exit(0)
  }
  if (attempt < attempts) await sleep(delayMs)
}

throw new Error(
  `${spec} was not found in the registry after ${attempts} attempts`
)
