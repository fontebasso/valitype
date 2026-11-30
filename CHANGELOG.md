# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.3] - 2026-11-30

### Fixed

* The `release` workflow passes the packed tarball to `npm publish` as a relative path. Without the leading `./`, npm read `package/valitype-4.0.2.tgz` as a GitHub repository shorthand and stopped before uploading, so 4.0.2 was tagged on GitHub but never published to npm. 4.0.3 contains all the changes listed for 4.0.2.

## [4.0.2] - 2026-11-30

Tagged on GitHub but not published to npm. Use 4.0.3.

### Fixed

* `pattern` and `validators.regex` now return the same result on every call when given a `RegExp` with the `g` or `y` flag. Previously the shared `lastIndex` made a reused regular expression fail on alternate calls. The value is matched from the start each time, `y` keeps matching only at the start, and the `lastIndex` of your regular expression is no longer changed. This also applies to regular expressions created in another realm.
* `type: 'number'` and `validators.range` now reject decimal inputs that cannot be represented as a finite JavaScript number, using the existing `INVALID_NUMBER` code. Inputs larger than `Number.MAX_VALUE`, such as a 400-digit integer, used to return `Infinity`, and non-zero inputs smaller than the smallest subnormal number, such as `0.` followed by 400 zeros and `1`, used to return `0`. Subnormal numbers and negative zero are still returned as before.
* The package can be loaded with `require()` on Node.js 22.12 and later. The `exports` field only declared the `import` condition, so `require('valitype')` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED` on every Node.js version.

### Security

* A reused `RegExp` with the `y` flag could accept values that do not match at the start. After a successful match, the next validation continued from the previous `lastIndex`, so `/abc/y` accepted `'zzzabc'`. A reused `RegExp` with the `g` flag could reject valid values. Both are fixed by the change above.

### Packaging

* `exports` now lists `types` first and uses the `default` condition for the ES module build. `import` resolves to the same file as before.
* The package is marked with `"sideEffects": false`.
* Declaration maps are no longer published. They pointed to source files that are not part of the package.

### Documentation

* The README describes valitype as strict, type-safe parsing for JavaScript and TypeScript, with examples for environment variables, command-line arguments, query parameters and headers.
* The README documents the current parsing rules: number grammar and representable range, floating-point rounding, empty strings, defaults, URL limits, string check order and the implementation-defined behavior of `validators.date()` without a complete format.
* The README has a runtime compatibility table that lists only what is tested, and describes `dist/valitype.umd.js` as an IIFE.
* `SECURITY.md` documents the supported versions, private vulnerability reporting, and that `ValidationError.value` keeps the raw input.
* `package.json` has a new description and keywords, and `homepage` points to https://valitype.js.org.
* The documentation site build adds canonical URLs, page descriptions, Open Graph metadata, `sitemap.xml` and `robots.txt`.

### Maintenance

* The test files are type checked in CI, and type tests in `tests/types` record the current public types.
* Property-based tests cover number parsing and stateful regular expressions, and the fuzz tests check that numbers are always finite.
* A `package` workflow packs the library once, checks the tarball with `publint` and `@arethetypeswrong/cli`, and runs a smoke test with `import`, `require()`, the IIFE build, TypeScript and esbuild on the latest Node.js 22, 24 and 26 releases.
* The `release` workflow publishes the tarball that passed validation. Before publishing it checks the tarball integrity, manifest, repository, npm version and that the version is not yet published, and requires a provenance attestation with `--provenance`. After publishing it checks the registry integrity and provenance.
* The README TypeScript examples are compiled in CI.
* A `security-audit` workflow checks all dependencies, including development dependencies, against the GitHub Advisory Database on pull requests, on `main`, daily and before each release. Accepted advisories must be listed in `scripts/security/audit-exceptions.json` for an exact package version, dependency path and set of dependents, with a justification, approval record and review date. One development-only advisory is accepted until 2026-12-31: GHSA-g3hv-75wg-m249 in `minimatch@10.2.6`, used only by `typedoc`.
* `SECURITY.md` documents the supported Node.js release lines and the end-of-life policy, and `CONTRIBUTING.md` documents the release procedure and what to do if post-publication verification fails.
* The release workflow verifies the registry signatures of the installed dependencies.
* Renovate also uses OSV vulnerability data.
* Added dependency review for pull requests and the OpenSSF Scorecard workflow.
* Added `publint`, `@arethetypeswrong/cli` and `@types/node` as development dependencies. The package still has no runtime dependencies.

## [4.0.1] - 2026-11-25

### Maintenance

* Updated `eslint` to `10.15.0`, `@typescript-eslint/*` to `8.74.0`, `vitest` and `@vitest/coverage-v8` to `5.1.2`, `fast-check` to `4.11.0` and `prettier` to `3.10.1`.
* Renovate no longer opens updates for the generated documentation.
* No changes to the public API or validation behavior. The package still has no runtime dependencies.

## [4.0.0] - 2026-10-29

### BREAKING

* `required: true` now also rejects an empty string with `REQUIRED`, including when the empty string comes from `default`.
* `type: 'url'` now follows RFC 3986 with RFC 3987 international characters and requires `scheme://`: any scheme is accepted (`postgres://`, `redis://`, `file://`…), while values the WHATWG parser tolerated, such as unencoded spaces, are rejected.
* `validators.date(format)` now rejects dates that do not exist, such as `2023-02-30`, when the format has `YYYY`, `MM` and `DD`.
* `errorMessage` on custom rules was renamed to `message`.

### Added

* String constraints `pattern`, `minLength`, `maxLength` and `format` (`json`, `date`), with the codes `PATTERN_MISMATCH`, `TOO_SHORT`, `TOO_LONG` and `INVALID_FORMAT`.
* Number constraints `min` and `max`, with the codes `BELOW_MIN` and `ABOVE_MAX`.
* `message` on every rule, replacing the message of any failure while keeping the `code`.
* `pattern` and `validators.regex` accept any `Matcher` (`{ test(value): boolean }`), so a linear-time engine such as RE2 can be plugged in.
* `validators.url()`.

### Fixed

* `validators.date(format)` now accepts valid dates in non-ISO formats such as `DD/MM/YYYY`, which were always rejected.

### Security

* Updated the development dependency `brace-expansion` to `5.0.12`, which fixes GHSA-3jxr-9vmj-r5cp and GHSA-q2hr-2g5m-vwhr. It is not shipped in the package, which still has no runtime dependencies.

### Maintenance

* Updated `typescript` to `6.0.3`, `vitest` and `@vitest/coverage-v8` to `5.0.5`, `eslint` to `10.13.0`, `@typescript-eslint/*` to `8.72.1`, `prettier` to `3.9.10`, `typedoc` to `0.28.20` and `esbuild` to `0.28.2`.
* Updated GitHub Actions pins (`actions/checkout` `7.0.1`, `actions/setup-node` `7.1.0`).
* TypeScript 7.0 updates are held until `@typescript-eslint` and `typedoc` support it.
* Test coverage is now 100% and enforced in CI.
* The documentation site keeps its `valitype.js.org` domain when the docs are regenerated.
* The npm package no longer ships `README.typedoc.md`; the typedoc readme is now `typedoc-readme.md`, outside the package.
* Release and coverage workflows now run on Node.js 26.
* The ESM build targets Node.js 22, the minimum supported version, instead of Node.js 18.
* Added a changelog, CODEOWNERS, Renovate, coverage upload to Coveralls, fuzz tests in CI and a release preflight with npm dist-tag channels.

## [3.0.0] - 2026-06-28

### BREAKING

* Node.js 20 is no longer supported; the minimum is Node.js 22.

### Added

* Node.js 26 support. `engines` is now `^22.0.0 || ^24.0.0 || ^26.0.0`.
* Monthly Node.js version audit workflow that opens an issue when the supported matrix drifts from endoflife.date.

### Changed

* Updated the package description, npm keywords and README.

### Maintenance

* No changes to the validation API.

## [2.0.2] - 2026-06-28

### Maintenance

* Published with npm Trusted Publishing (OIDC) instead of a long-lived token. No changes to the package.

## [2.0.1] - 2026-06-28

2.0.0 was never published.

### BREAKING

* Node.js 18 is no longer supported.
* `validateValue` throws `ValidationError` instead of a generic `Error`.
* Numbers accept only decimal values, URLs require `http` or `https`, and `validators.date('YYYY-MM-DD')` checks the string format.

### Added

* `ValidationError` with `key`, `value` and `code`.
* `validators.awsArn` supports the `aws-cn` and `aws-us-gov` partitions.

### Changed

* `validators.all()` ignores entries that are not functions.

### Maintenance

* Build moved from `tsup` to `esbuild` and `tsc`; GitHub Actions pinned by commit SHA; CI on Node.js 20, 22 and 24.

## [1.1.0] - 2025-05-11

### Added

* Custom rules with `type: 'custom'` and the `validators` helpers (`regex`, `range`, `oneOf`, `date`, `json`, `awsArn`, `all`).

## [1.0.3] - 2025-05-10

### Fixed

* Added the `.js` extension to ESM exports for Node.js compatibility.

## [1.0.2] - 2025-05-10

### Fixed

* Added the `.js` extension to ESM exports for Node.js compatibility.

## [1.0.1] - 2025-05-10

### Fixed

* Added the `.js` extension to ESM exports for Node.js compatibility.

## [1.0.0] - 2025-05-10

### Added

* Initial release: runtime validation for strings, numbers, booleans, URLs and enums, with no dependencies.
