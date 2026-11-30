import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { validateValue, validators, ValidationError } from '../src/index.js'

const DECIMAL = /^-?\d+(\.\d+)?$/

const parse = (raw: string, rule: { min?: number; max?: number } = {}) =>
  validateValue('N', raw, { type: 'number', ...rule })

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return undefined
  } catch (err) {
    if (!(err instanceof ValidationError)) throw err
    return err.code
  }
}

const overflowing = fc.stringMatching(/^-?[1-9]\d{309,400}(\.\d{1,5})?$/)
const underflowing = fc
  .tuple(
    fc.boolean(),
    fc.integer({ min: 330, max: 400 }),
    fc.stringMatching(/^[1-9]\d{0,5}$/)
  )
  .map(
    ([negative, zeros, digits]) =>
      `${negative ? '-' : ''}0.${'0'.repeat(zeros)}${digits}`
  )

describe('number parsing: lexical validity', () => {
  it('rejects every input outside the decimal grammar', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 40 }).filter((raw) => !DECIMAL.test(raw)),
        (raw) => codeOf(() => parse(raw)) === 'INVALID_NUMBER'
      )
    )
  })

  it.each([
    '',
    ' 1',
    '1 ',
    '+1',
    '.5',
    '1.',
    '1e3',
    '0x10',
    '1_000',
    'Infinity',
    'NaN',
    '١٢٣',
  ])('rejects %j', (raw) => {
    expect(codeOf(() => parse(raw))).toBe('INVALID_NUMBER')
  })
})

describe('number parsing: representability', () => {
  it('accepts bounded decimals and returns Number(raw)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^-?\d{1,30}(\.\d{1,30})?$/), (raw) =>
        Object.is(parse(raw), Number(raw))
      )
    )
  })

  it('never returns a non-finite number', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.stringMatching(/^-?\d{1,400}(\.\d{1,400})?$/), overflowing),
        (raw) => {
          try {
            return Number.isFinite(parse(raw))
          } catch (err) {
            return err instanceof ValidationError
          }
        }
      )
    )
  })

  it('rejects inputs that overflow to infinity', () => {
    fc.assert(
      fc.property(overflowing, (raw) => {
        return codeOf(() => parse(raw)) === 'INVALID_NUMBER'
      })
    )
  })

  it('rejects non-zero inputs that underflow to zero', () => {
    fc.assert(
      fc.property(underflowing, (raw) => {
        return codeOf(() => parse(raw)) === 'INVALID_NUMBER'
      })
    )
  })

  it('accepts the largest finite and smallest subnormal magnitudes', () => {
    const largest = '179769313486231570' + '0'.repeat(291)
    expect(parse(largest)).toBe(Number.MAX_VALUE)
    expect(parse(`0.${'0'.repeat(323)}5`)).toBe(Number.MIN_VALUE)
    expect(parse(`-0.${'0'.repeat(323)}5`)).toBe(-Number.MIN_VALUE)
  })

  it('accepts zero written with any number of zeros', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^0{1,400}(\.0{1,400})?$/), (raw) =>
        Object.is(parse(raw), 0)
      )
    )
  })

  it('preserves negative zero', () => {
    expect(Object.is(parse('-0'), -0)).toBe(true)
    expect(Object.is(parse('-0.000'), -0)).toBe(true)
    expect(Object.is(parse('-00'), -0)).toBe(true)
  })

  it('rounds integers beyond the safe range to the nearest double', () => {
    expect(parse('9007199254740993')).toBe(9007199254740992)
  })
})

describe('number parsing: error precedence', () => {
  it('reports INVALID_NUMBER before range constraints', () => {
    const huge = '1' + '0'.repeat(400)
    expect(codeOf(() => parse(huge, { max: 10 }))).toBe('INVALID_NUMBER')
    expect(codeOf(() => parse(`-${huge}`, { min: 0 }))).toBe('INVALID_NUMBER')
  })

  it('compares negative zero as equal to zero in range constraints', () => {
    expect(Object.is(parse('-0', { min: 0, max: 0 }), -0)).toBe(true)
  })
})

describe('validators.range uses the same number parsing', () => {
  it('rejects overflow and underflow even with unbounded limits', () => {
    const range = validators.range(-Infinity, Infinity, 'out of range')
    fc.assert(
      fc.property(fc.oneof(overflowing, underflowing), (raw) => {
        return range(raw) === 'out of range'
      })
    )
  })

  it('accepts subnormal values within the limits', () => {
    const range = validators.range(0, 1)
    expect(range(`0.${'0'.repeat(323)}5`)).toBe(true)
  })
})
