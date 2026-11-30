# valitype

[![tests](https://github.com/fontebasso/valitype/actions/workflows/tests.yml/badge.svg)](https://github.com/fontebasso/valitype/actions/workflows/tests.yml)
[![CodeQL](https://github.com/fontebasso/valitype/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/fontebasso/valitype/actions/workflows/github-code-scanning/codeql)
[![Coverage Status](https://coveralls.io/repos/github/fontebasso/valitype/badge.svg?branch=main)](https://coveralls.io/github/fontebasso/valitype?branch=main)
[![npm](https://img.shields.io/npm/v/valitype)](https://www.npmjs.com/package/valitype)
[![npm downloads](https://img.shields.io/npm/dw/valitype)](https://www.npmjs.com/package/valitype)
[![bundle size](https://img.shields.io/bundlephobia/minzip/valitype)](https://bundlephobia.com/package/valitype)
[![size](https://img.shields.io/npm/unpacked-size/valitype)](https://www.npmjs.com/package/valitype)
[![stars](https://img.shields.io/github/stars/fontebasso/valitype?style=flat)](https://github.com/fontebasso/valitype/stargazers)
[![license](https://img.shields.io/npm/l/valitype)](LICENSE)

**Trust your values.** Strict, type-safe parsing for JavaScript and TypeScript.

Applications receive many values as text: environment variables, command-line arguments, query parameters, headers and configuration entries. `valitype` turns each of those strings into a typed value with explicit, documented parsing rules, or throws a structured `ValidationError` that tells you which value failed and why.

- **Strict parsing**: `' 1'`, `'1e3'`, `'0x10'` and `'TRUE'` are rejected instead of being coerced.
- **Typed results**: the return type follows the rule (`number`, `boolean`, `string`).
- **Structured errors**: every failure carries a `key` and a machine-readable `code`.
- **Composable validators**: combine built-in and custom checks with `validators.all`.
- **Zero runtime dependencies**.

## Installation

```bash
npm install valitype
```

## Quick start

```typescript
import { validateValue } from 'valitype'

const port = validateValue('PORT', '8080', {
  type: 'number',
  min: 1,
  max: 65535,
  required: true,
})
// port: number = 8080

validateValue('PORT', '80.5.1', { type: 'number' })
// throws ValidationError: code 'INVALID_NUMBER', message 'PORT must be a valid number'
```

The first argument is the name used in error messages, the second is the raw string (or `undefined` when the value is absent), and the third is the rule.

## Use cases

The input is always a `string` or `undefined`, so the same rules apply wherever the text comes from.

Environment variables:

```typescript
const config = {
  port: validateValue('PORT', process.env.PORT, { type: 'number', required: true }),
  debug: validateValue('DEBUG', process.env.DEBUG, { type: 'boolean', default: false }),
  databaseUrl: validateValue('DATABASE_URL', process.env.DATABASE_URL, { type: 'url', required: true }),
}
```

Command-line arguments, using Node.js `util.parseArgs`:

```typescript
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { retries: { type: 'string' } } })
const retries = validateValue('--retries', values.retries, { type: 'number', min: 0, default: 3 })
```

Query parameters and headers, using the Fetch API (`get` returns `null` when missing):

```typescript
const url = new URL(request.url)
const page = validateValue('page', url.searchParams.get('page') ?? undefined, {
  type: 'number',
  min: 1,
  default: 1,
})
const timeout = validateValue('x-timeout-ms', request.headers.get('x-timeout-ms') ?? undefined, {
  type: 'number',
  min: 0,
  max: 30000,
  default: 5000,
})
```

## Rules

| Rule | Returns | Accepts |
|---|---|---|
| `{ type: 'string' }` | `string` | Any string, optionally constrained |
| `{ type: 'number' }` | `number` | Decimal numbers, see [Numbers](#numbers) |
| `{ type: 'boolean' }` | `boolean` | `'true'` or `'false'` only |
| `{ type: 'url' }` | `string` | URIs with `scheme://`, see [URLs](#urls) |
| `{ type: { enum: string[] } }` | `string` | One of the listed values, case-sensitive |
| `{ type: 'custom', validator }` | `string` | Values accepted by your validator |

Every rule accepts `required`, `default` and `message`:

- **Absent values**: only `undefined` is absent. An absent value takes the `default` when one is set; otherwise `validateValue` returns `undefined`.
- **`required: true`** rejects an absent value and the empty string with `REQUIRED`.
- **Empty strings** are present values. Without `required`, `''` is parsed by the rule: it is returned by `string` rules and rejected by `number`, `boolean`, `url` and `enum` rules.
- **`default`** values are parsed and validated like any other input, so a default that breaks the rule throws.
- **`message`** replaces the message of every failure of the rule; the `code` is kept.

The TypeScript return type does not include `undefined` for rules without `required` or `default`, although `validateValue` returns `undefined` for an absent value in that case. Use `required: true` or a `default` when the value must be present.

## Parsing semantics

### Numbers

A number must match `-?digits` or `-?digits.digits` using ASCII digits, and its value must be representable as a finite JavaScript number.

| Input | Result |
|---|---|
| `'42'`, `'-3.5'`, `'0001'` | `42`, `-3.5`, `1` (leading zeros are read as decimal) |
| `'-0'` | `-0` |
| `''`, `' 1'`, `'+1'`, `'.5'`, `'1.'`, `'1e3'`, `'0x10'`, `'1_000'`, `'Infinity'`, `'NaN'` | `INVALID_NUMBER` |
| a value too large for a JavaScript number (more than 1.7976931348623157e308) | `INVALID_NUMBER` |
| a non-zero value too small to be distinguished from zero (below about 5e-324) | `INVALID_NUMBER` |

Values are converted with the IEEE 754 double-precision rules used by `Number()`. Decimal fractions such as `'0.1'` and integers above `Number.MAX_SAFE_INTEGER` are rounded to the nearest representable number: `'9007199254740993'` becomes `9007199254740992`. Keep identifiers and other large integers as strings with `{ type: 'string', pattern: /^\d+$/ }`.

| Option | Code | Notes |
|---|---|---|
| `min` | `BELOW_MIN` | Inclusive, checked after parsing |
| `max` | `ABOVE_MAX` | Inclusive, checked after parsing |

### Booleans

Only `'true'` and `'false'` are accepted. `'TRUE'`, `'1'`, `'yes'` and `''` fail with `INVALID_BOOLEAN`.

### URLs

`url` follows the RFC 3986 generic syntax with RFC 3987 international characters and requires `scheme://`. Any scheme is accepted (`https://`, `postgres://`, `redis://`, `file://`), while values such as `mailto:user@example.com` or URLs with unencoded spaces fail with `INVALID_URL`.

The check is syntactic. It does not verify that a host is present (`'http://'` is accepted), that a port is within `0`–`65535`, or that the host resolves. Combine it with a pattern when you need more:

```typescript
validateValue('API_URL', process.env.API_URL, {
  type: 'custom',
  validator: validators.all(validators.url(), validators.regex(/^https:\/\/[^/:]+/i, 'Must be an https URL with a host')),
})
```

### Enums

The value must be exactly one of the listed strings. Matching is case-sensitive and there is no trimming.

### Strings

```typescript
validateValue('API_KEY', process.env.API_KEY, {
  type: 'string',
  required: true,
  pattern: /^sk_/,
  minLength: 32,
  maxLength: 64,
})

validateValue('FEATURES', process.env.FEATURES, { type: 'string', format: 'json' })
validateValue('LAUNCH_DATE', process.env.LAUNCH_DATE, { type: 'string', format: 'date' })
```

| Option | Code | Notes |
|---|---|---|
| `pattern` | `PATTERN_MISMATCH` | `RegExp` or any `{ test(value): boolean }`, not anchored |
| `minLength` | `TOO_SHORT` | Inclusive, counts code points |
| `maxLength` | `TOO_LONG` | Inclusive, counts code points |
| `format: 'json'` | `INVALID_FORMAT` | Accepted by `JSON.parse` |
| `format: 'date'` | `INVALID_FORMAT` | `YYYY-MM-DD`, must exist in the proleptic Gregorian calendar |

Checks run in this order and stop at the first failure: `pattern`, `minLength`, `maxLength`, `format`. Because `pattern` runs first, `maxLength` does not limit the input that reaches your regular expression.

A `RegExp` with the `g` or `y` flag is evaluated from the start of the value on every call, and its `lastIndex` is left unchanged.

`pattern` accepts a `Matcher`, so you can plug in a linear-time engine such as RE2 for values you do not control:

```typescript
import { RE2JS } from 're2js'

const re = RE2JS.compile('^[a-z0-9]+$')
validateValue('SLUG', process.env.SLUG, {
  type: 'string',
  pattern: { test: (value) => re.matcher(value).find() },
})
```

## Built-in validators

Use these with `{ type: 'custom', validator: ... }`. Each returns `true` or an error message.

```typescript
validators.regex(/^[A-Z]{3}$/, 'Must be 3 uppercase letters')

validators.range(1, 65535, 'Must be a valid port')

validators.oneOf(['us-east-1', 'eu-west-1'], 'Unsupported region')

validators.date('YYYY-MM-DD')

validators.json()

validators.url()

validators.awsArn('lambda')

validators.all(
  validators.regex(/^[A-Z]/),
  validators.oneOf(['Alpha', 'Beta', 'Gamma'])
)
```

- `validators.range(min, max)` parses the value with the same rules as `type: 'number'`.
- `validators.date(format)` checks the value against `format`. When the format contains `YYYY`, `MM` and `DD`, the date must also exist (`2023-02-30` fails).
- `validators.date()` without a format, and formats that do not contain all of `YYYY`, `MM` and `DD`, fall back to the JavaScript `Date` parser. Its accepted inputs are implementation-defined: for example, `validators.date()` accepts `'2023-02-30'`, and `validators.date('MM/YYYY')` rejects `'12/2020'` in Node.js. Prefer `format: 'date'` or a full `YYYY`/`MM`/`DD` format.
- `validators.awsArn()` supports the `aws`, `aws-cn` and `aws-us-gov` partitions.
- Custom validators that throw are not converted into `ValidationError`; the original exception propagates.

## Error handling

Every validation failure throws a `ValidationError`:

```typescript
import { validateValue, ValidationError } from 'valitype'

try {
  validateValue('PORT', '0xff', { type: 'number', required: true })
} catch (err) {
  if (err instanceof ValidationError) {
    console.log(err.code)    // 'INVALID_NUMBER'
    console.log(err.key)     // 'PORT'
    console.log(err.value)   // '0xff'
    console.log(err.message) // 'PORT must be a valid number'
  }
}
```

Available codes: `REQUIRED` · `INVALID_NUMBER` · `INVALID_BOOLEAN` · `INVALID_URL` · `INVALID_ENUM` · `INVALID_CUSTOM` · `TOO_SHORT` · `TOO_LONG` · `PATTERN_MISMATCH` · `INVALID_FORMAT` · `BELOW_MIN` · `ABOVE_MAX` · `UNKNOWN_RULE`

> **Sensitive values.** `err.value` holds the raw input, and it is an enumerable property: `JSON.stringify(err)`, `console.log(err)` and error reporting tools can include it. When the input may be a secret, log `err.key`, `err.code` and `err.message` instead of the error object. Built-in messages do not include the input, but messages returned by your custom validators or set with `message` are used as written.

## Runtime compatibility

`valitype` is published as an ES module with TypeScript declarations, plus a browser build that exposes a `Valitype` global.

| Environment | Status |
|---|---|
| Node.js 22, 24, 26 with `import` | Tested on the latest release of each line |
| Node.js 22, 24, 26 with `require()` | Tested on the latest release of each line. According to the Node.js documentation, `require()` of ES modules is available without a flag from 22.12 and stops printing an `ExperimentalWarning` from 22.13. On Node.js 22.0–22.11, use `import()` |
| TypeScript with `moduleResolution` `bundler`, `node16` or `nodenext` | Tested with TypeScript 6.0. CommonJS files need `module: "nodenext"`; with `module: "node16"`, TypeScript rejects `require` of ES modules |
| esbuild | Tested. Other bundlers resolve the package through the standard `exports` field but are not tested |
| `dist/valitype.umd.js` | An IIFE, not a UMD module: it defines a global `Valitype` and is compiled for ES2017. Tested in a Node.js VM context, not in browsers |
| Browsers, Bun, Deno, Cloudflare Workers, other runtimes | Not verified |

The library code does not use platform-specific APIs, but only the environments marked as tested are covered by automated checks. The package is marked as free of side effects.

Use a security-maintained Node.js release line on its latest patch release. Supported release lines and the end-of-life policy are described in [SECURITY.md](SECURITY.md#supported-runtimes).

## When to use something else

[Zod](https://zod.dev/), [Valibot](https://valibot.dev/), [ArkType](https://arktype.io/), [Joi](https://joi.dev/) and [Yup](https://github.com/jquense/yup) are schema libraries. Use them when you need to validate objects, arrays, nested data, unions or transformations.

`valitype` focuses on a single job: parsing one string into one typed value with strict, predictable rules. It does not validate objects or arrays and does not accept non-string input.

## Security

- Zero runtime dependencies.
- Published from GitHub Actions with npm Trusted Publishing and provenance.
- CodeQL code scanning through the GitHub default setup.

Read [SECURITY.md](SECURITY.md) for the security model, its limitations and how to report a vulnerability.

## Migrating from 3.x

- `required: true` now rejects an empty string with `REQUIRED`. Drop `required` if an empty value is valid.
- `url` accepts any scheme (`postgres://`, `redis://`, `file://`...) and follows RFC 3986/3987 instead of the WHATWG parser. To keep http/https only, use `{ type: 'custom', validator: validators.all(validators.url(), validators.regex(/^https?:\/\//i)) }`.
- `validators.date(format)` rejects dates that do not exist, such as `2023-02-30`.
- `errorMessage` on custom rules is now `message`.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This library is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
