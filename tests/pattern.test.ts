import { runInNewContext } from 'node:vm'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { validateValue, validators } from '../src/index.js'

const viaRule = (pattern: RegExp, value: string) => {
  try {
    validateValue('K', value, { type: 'string', pattern })
    return true
  } catch {
    return false
  }
}

const viaValidator = (pattern: RegExp, value: string) =>
  validators.regex(pattern)(value) === true

describe.each([
  ['string rule pattern', viaRule],
  ['validators.regex', viaValidator],
])('%s with stateful regular expressions', (_, matches) => {
  it('returns the same result on repeated calls with a global regex', () => {
    const pattern = /abc/g
    expect([1, 2, 3, 4].map(() => matches(pattern, 'abc'))).toEqual([
      true,
      true,
      true,
      true,
    ])
  })

  it('returns the same result on repeated calls with a sticky regex', () => {
    const pattern = /abc/y
    expect([1, 2, 3].map(() => matches(pattern, 'abc'))).toEqual([
      true,
      true,
      true,
    ])
  })

  it('keeps sticky regexes anchored at the start of the value', () => {
    const pattern = /abc/y
    expect(matches(pattern, 'xabc')).toBe(false)
    expect(matches(pattern, 'abcx')).toBe(true)
  })

  it('does not continue a sticky match from a previous call', () => {
    const pattern = /abc/y
    expect(matches(pattern, 'abc')).toBe(true)
    expect(matches(pattern, 'zzzabc')).toBe(false)
  })

  it('searches the whole value with a global regex', () => {
    expect(matches(/abc/g, 'xabc')).toBe(true)
  })

  it('does not change lastIndex of the given regex', () => {
    const pattern = /abc/gy
    pattern.lastIndex = 2
    matches(pattern, 'abc')
    matches(pattern, 'zzz')
    expect(pattern.lastIndex).toBe(2)
  })

  it('handles regexes created in another realm', () => {
    const pattern = runInNewContext('/abc/g') as RegExp
    expect(pattern instanceof RegExp).toBe(false)
    expect([1, 2, 3].map(() => matches(pattern, 'abc'))).toEqual([
      true,
      true,
      true,
    ])
    expect(pattern.lastIndex).toBe(0)
  })

  it('is idempotent for any value and flag combination', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('', 'g', 'y', 'gy', 'gi', 'yi'),
        fc.oneof(
          fc.string({ maxLength: 20 }),
          fc.stringMatching(/^[xa]{0,3}a+b[xb]{0,3}$/)
        ),
        (flags, value) => {
          const pattern = new RegExp('a+b', flags)
          const first = matches(pattern, value)
          return [1, 2, 3].every(() => matches(pattern, value) === first)
        }
      )
    )
  })
})

describe('Matcher patterns', () => {
  it('calls test on non-RegExp matchers once per validation', () => {
    let calls = 0
    const matcher = {
      test: (value: string) => {
        calls += 1
        return value === 'ok'
      },
    }
    expect(validateValue('K', 'ok', { type: 'string', pattern: matcher })).toBe(
      'ok'
    )
    expect(validators.regex(matcher)('ok')).toBe(true)
    expect(calls).toBe(2)
  })
})
