# Contributing

Work from a clean checkout. Use Node.js 24 or newer and npm. Keep new controls independent of application services and system fonts available as fallbacks. Include the accessible name, focus behavior and keyboard interaction in the declaration and tests.

1. Install the locked tools with `npm ci --prefix site/ui-checks --ignore-scripts`.
2. Run `npm run test:examples` for the README and plain HTML examples. Use `npm run test:package` to pack, install, type-check and bundle each public entry.
3. After an export change, run `npm run api`. For a change to example source, run `node site/ui-checks/syntax-data.mjs` to refresh the syntax maps.
4. Run `npm test` and `npm run build`. Choose a fresh output path with `node scripts/build.mjs another-directory` for a second build. The adjacent manifest records every output file's SHA-256 digest.
5. Describe what you tested in the pull request. For interface changes, check light and dark themes, small widths, long labels, right-to-left layout, keyboard navigation and focus. Include a reproduction for bug fixes.

## Versioning

The release source of truth is [the library package](site/ui/lib/package.json). Changes under `site/ui` need a higher semantic version and build, a prepended entry in [the changelog](site/ui/lib/releases.js) and matching download metadata. Keep existing releases intact. Use `node site/ui-checks/number.mjs VERSION changes.json` once with the new version and an array of change records like those in [latest.json](site/ui/latest.json). Update the filename in the root README, then run `npm run api`.

For a pull request, set `UI_BASE_SHA` to the full commit hash of the trusted comparison base in a checkout containing both revisions. The tests check version progression and changelog preservation against that base. A source archive with no Git metadata runs the standalone content checks only. Review and publication are separate from the local commands. Never add credentials, generated packages or deployment workflows to a contribution.
