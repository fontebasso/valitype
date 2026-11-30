const DECIMAL_RE = /^-?\d+(\.\d+)?$/
const NON_ZERO_DIGIT_RE = /[1-9]/

export function parseDecimal(value: string): number | undefined {
  if (!DECIMAL_RE.test(value)) return undefined
  const num = Number(value)
  if (!Number.isFinite(num)) return undefined
  if (num === 0 && NON_ZERO_DIGIT_RE.test(value)) return undefined
  return num
}
