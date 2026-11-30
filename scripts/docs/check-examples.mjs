import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve('.')
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const dir = join(root, 'node_modules', '.cache', 'valitype-readme-examples')

const PRELUDE = `import { validateValue, validators, ValidationError } from 'valitype'
void validateValue
void validators
void ValidationError
declare const request: Request
export {}
`

const EXTERNALS = `declare module 're2js' {
  export const RE2JS: {
    compile(pattern: string): { matcher(value: string): { find(): boolean } }
  }
}
`

const blocks = [...readme.matchAll(/```typescript\n([\s\S]*?)```/g)].map(
  (match) => match[1]
)
if (blocks.length === 0)
  throw new Error('No TypeScript examples found in README.md')

rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })

try {
  const files = blocks.map((code, index) => {
    const lines = code.split('\n')
    const imports = lines.filter(
      (line) => line.startsWith('import ') && !line.includes("from 'valitype'")
    )
    const body = lines.filter((line) => !line.startsWith('import '))
    const file = `example-${index + 1}.ts`
    writeFileSync(join(dir, file), [...imports, PRELUDE, ...body].join('\n'))
    return file
  })
  writeFileSync(join(dir, 'externals.d.ts'), EXTERNALS)
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        target: 'es2022',
        module: 'esnext',
        moduleResolution: 'bundler',
        lib: ['es2022', 'dom'],
        types: ['node'],
        paths: { valitype: [join(root, 'src', 'index.ts')] },
      },
      files: ['externals.d.ts', ...files],
    })
  )
  execFileSync(
    process.execPath,
    [join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', dir],
    { stdio: 'inherit' }
  )
  console.log(`README examples: ${files.length} compiled`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
