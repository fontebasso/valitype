import type { Matcher } from './rules.js'

function isStatefulRegExp(pattern: RegExp | Matcher): pattern is RegExp {
  return (
    Object.prototype.toString.call(pattern) === '[object RegExp]' &&
    ((pattern as RegExp).global || (pattern as RegExp).sticky)
  )
}

export function testPattern(pattern: RegExp | Matcher, value: string): boolean {
  if (isStatefulRegExp(pattern)) return new RegExp(pattern).test(value)
  return pattern.test(value)
}
