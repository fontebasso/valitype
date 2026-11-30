# Contributing to valitype

Thanks for your interest in contributing!

## How to contribute

1. **Fork the repository**
2. **Create a new branch** for your feature or fix
3. **Write clear, focused commits**
4. **Ensure tests pass** with `npm test`
5. **Open a pull request** with a clear description

## Code style

- Follow TypeScript best practices
- Keep the library lightweight and dependency-free
- Favor explicit and predictable logic

## Testing

We use [Vitest](https://vitest.dev). Run all tests, including the type tests in `tests/types`, with:

```bash
npm test
```

Other checks that run in CI:

```bash
npm run typecheck
npm run docs:check
npm run lint
npm run test:coverage
npm run fuzz
node scripts/security/audit.mjs
```

`docs:check` compiles the TypeScript examples in the README.

`scripts/security/audit.mjs` runs `npm audit`, including development dependencies, and fails on every finding that is not covered by `scripts/security/audit-exceptions.json`. An exception covers one advisory for one exact installed package version, lockfile path and set of dependents, so the same advisory in another package, version or dependency path still fails. Each exception must explain why it does not apply or cannot be fixed yet, list compensating controls, record who approved it and when, and set a `reviewBy` date. The check fails when an exception is unapproved, expired, or no longer matches an installed dependency, so exceptions are removed as soon as a fix is installed. Accepted findings are still printed and reported as warnings in GitHub Actions. The audit runs on pull requests, on `main`, daily, and before every release.

To check the package that would be published, build and pack it, then run the smoke test against the tarball:

```bash
npm run build && npm run build:umd
mkdir -p package
npm pack --pack-destination package
node scripts/package/smoke.mjs package/valitype-<version>.tgz --tooling
```

## Releases

Releases are cut by the maintainer:

1. A `chore(release): prepare vX.Y.Z` pull request updates `version` in `package.json` and `package-lock.json` and moves the `CHANGELOG.md` entries into the new version.
2. A GitHub release is published with the tag `vX.Y.Z`. Older tags without the `v` prefix are kept as they are.
3. The `release` workflow audits the dependencies, builds, tests and packs the package once, and checks the tarball with `publint`, `attw` and the smoke test.
4. Before publishing, it checks the tarball integrity, the manifest, the repository, the npm version and that the version is not yet published. It then publishes that same tarball with Trusted Publishing and `--provenance`, so npm stops before uploading if it cannot create a provenance attestation.
5. After publishing, it checks that the registry integrity matches the validated tarball and that a provenance attestation is present.

There is no fallback that publishes without provenance. A failure before publishing leaves the registry unchanged: fix the cause and run the release again.

### If post-publication verification fails

npm versions are immutable, so a published version cannot be replaced.

1. Do not publish again under the same version, and do not move the `latest` dist-tag until the cause is understood.
2. If the integrity does not match the validated tarball, treat it as a possible compromise: deprecate the version with `npm deprecate valitype@X.Y.Z "<reason>"`, report it to npm support, review the Trusted Publishing configuration and recent workflow runs, and open a private security advisory.
3. If provenance is missing, deprecate the version and publish a new patch version through the release workflow once the cause is fixed.
4. If the registry did not show the version in time, check it again manually before taking any other action.
5. Record what happened in the release notes of the next version.
