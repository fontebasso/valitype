import { describe, expectTypeOf, it } from 'vitest'
import {
  validateValue,
  validators,
  ValidationError,
  type CustomValidatorFn,
  type Matcher,
  type Rule,
  type ValidationErrorCode,
} from '../../src/index.js'

describe('validateValue return types (4.x contract)', () => {
  it('maps each rule type to its value type', () => {
    expectTypeOf(
      validateValue('K', 'a', { type: 'string', required: true })
    ).toEqualTypeOf<string>()
    expectTypeOf(
      validateValue('K', '1', { type: 'number', required: true })
    ).toEqualTypeOf<number>()
    expectTypeOf(
      validateValue('K', 'true', { type: 'boolean', required: true })
    ).toEqualTypeOf<boolean>()
    expectTypeOf(
      validateValue('K', 'https://a.b', { type: 'url', required: true })
    ).toEqualTypeOf<string>()
    expectTypeOf(
      validateValue('K', 'a', { type: { enum: ['a', 'b'] }, required: true })
    ).toEqualTypeOf<string>()
    expectTypeOf(
      validateValue('K', 'a', {
        type: 'custom',
        validator: () => true,
        required: true,
      })
    ).toEqualTypeOf<string>()
  })

  it('does not include undefined for optional rules in 4.x', () => {
    expectTypeOf(
      validateValue('K', undefined, { type: 'number' })
    ).toEqualTypeOf<number>()
  })

  it('accepts only string or undefined as input', () => {
    expectTypeOf(validateValue).parameter(1).toEqualTypeOf<string | undefined>()
  })

  it('requires defaults to match the rule value type', () => {
    validateValue('K', undefined, { type: 'number', default: 1 })
    // @ts-expect-error
    validateValue('K', undefined, { type: 'number', default: '1' })
  })

  it('rejects mutable-incompatible readonly enum options in 4.x', () => {
    const options = ['a', 'b'] as const
    // @ts-expect-error
    validateValue('K', 'a', { type: { enum: options } })
  })

  it('accepts reusable rules declared with as const satisfies Rule', () => {
    const rule = {
      type: 'number',
      min: 1,
      required: true,
    } as const satisfies Rule
    expectTypeOf(validateValue('K', '1', rule)).toEqualTypeOf<number>()
  })
})

describe('public types', () => {
  it('exposes a Matcher-compatible pattern option', () => {
    const matcher: Matcher = { test: (value) => value.length > 0 }
    validateValue('K', 'a', { type: 'string', pattern: matcher })
    validateValue('K', 'a', { type: 'string', pattern: /a/ })
  })

  it('types built-in validators as custom validator functions', () => {
    expectTypeOf(validators.regex(/a/)).toEqualTypeOf<CustomValidatorFn>()
    expectTypeOf(validators.all()).toEqualTypeOf<CustomValidatorFn>()
  })

  it('exposes structured error fields', () => {
    const error = new ValidationError({
      key: 'K',
      value: undefined,
      code: 'REQUIRED',
      message: 'K is required',
    })
    expectTypeOf(error.key).toEqualTypeOf<string>()
    expectTypeOf(error.value).toEqualTypeOf<string | undefined>()
    expectTypeOf(error.code).toEqualTypeOf<ValidationErrorCode>()
  })
})
