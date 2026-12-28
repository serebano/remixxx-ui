# Third-party notices

The standalone DOM entry points use web platform APIs. The optional React adapters require the consuming application to supply [React 19](https://github.com/facebook/react/blob/main/LICENSE) under its MIT license. The package does not embed React, browser binaries or font files.

The [development lockfile](site/ui-checks/package-lock.json) records dependency versions, source URLs, integrity hashes and license identifiers. The following direct development dependencies remain under their own terms.

| Tool | Use | License |
| --- | --- | --- |
| @babel/parser and PrismJS | Generate syntax span data from the examples | MIT |
| React, React DOM and @types/react | Adapter and declaration tests | MIT |
| esbuild | Bundle checks and explorer build | MIT |
| jsdom | DOM interaction tests | MIT |
| TypeScript | Type checking | Apache-2.0 |

The tools and their dependency trees are installed separately. Their upstream license files remain in their packages. The optional browser checks use Playwright Core and pngjs supplied by the tester. The library archive contains neither the tools nor their assets.

The MIT license covers original code. It grants no trademark rights or endorsement. Retain applicable notices when distributing third-party dependencies.
