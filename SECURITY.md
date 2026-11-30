# Security Policy

## Supported versions

Security fixes are released for the latest major version of `valitype`.

| Version | Supported |
| ------- | --------- |
| 4.x     | Yes       |
| < 4.0   | No        |

When a new major version is released, the previous major version may receive fixes for critical vulnerabilities at the maintainer's discretion. There is no fixed support window for previous major versions, so upgrading to the latest major version is the supported path.

## Supported runtimes

`valitype` supports the Node.js release lines listed in `engines` in `package.json` (currently 22, 24 and 26) and is tested in CI on the latest release of each line.

- Use a Node.js release line that is still maintained by the Node.js project, on its latest patch release. Compatibility with a runtime version does not mean that version is free of known vulnerabilities.
- When a Node.js release line reaches end of life, it is removed from the supported lines and from CI in the next major version of `valitype`.
- Results observed on other runtimes or versions, including older Node.js releases, are not official support.

## Reporting a vulnerability

Please do **not** open a public GitHub issue for security problems.

Report vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/fontebasso/valitype/security/advisories/new), or by email to **[samuel.txd@gmail.com](mailto:samuel.txd@gmail.com)**.

Include the affected version, a description of the issue and, if possible, a minimal reproduction. You will receive an acknowledgement, and fixes are coordinated with the reporter before public disclosure.

## Security model

`valitype` parses strings into typed values and reports values that do not match a rule. It performs syntactic validation only: it does not check that a URL is reachable, that a host exists, or that a value is safe to use in SQL, HTML, shell commands or other contexts. Encode or escape values for the context where you use them.

### Sensitive values in errors

`ValidationError` keeps the raw input in its `value` property. The property is enumerable, so it can appear in:

- `JSON.stringify(error)`;
- `console.log(error)`, `util.inspect(error)` and loggers that print error objects;
- error reporting services that capture error properties.

Built-in error messages do not contain the input. Messages returned by custom validators and messages set with the `message` option are used as written, and exceptions thrown by custom validators are propagated unchanged.

When a value may be a secret, such as a password, token or connection string, do not log or report the error object. Log `error.key`, `error.code` and `error.message` instead.

### Regular expressions

Patterns passed to `pattern` or `validators.regex` run on the full input. String checks run in this order: `pattern`, `minLength`, `maxLength`, `format`, so `maxLength` does not limit the input that reaches your regular expression.

A regular expression with nested quantifiers can take a very long time on crafted input. For values you do not control, use a linear-time engine such as RE2 through a `Matcher` (`{ test(value): boolean }`), keep patterns simple, and limit the input length before calling `validateValue`.

### Supply chain

- `valitype` has no runtime dependencies.
- Releases are published from GitHub Actions using npm Trusted Publishing, with npm provenance attestations.
- GitHub Actions are pinned to commit SHAs and use read-only permissions unless a job needs more.
- Code is scanned with CodeQL.

Having no runtime dependencies reduces exposure to third-party packages, but it does not remove the need to review `valitype` itself.
