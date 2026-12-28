# Using Remixxx UI in a web project

Use [the repository](https://github.com/serebano/remixxx-ui-web) and [the explorer](https://ui.remi.xxx/) for the same version. The public web library lives in `site/ui/lib`. Start with the [Quick Start](README.md#quick-start), [export index](API.md) and [component guide](site/ui/lib/README.md).

## Integration checklist

1. Follow the project's own instructions and conventions. Inspect its package manager, framework, supported browsers and existing controls.
2. Read `site/ui/lib/package.json` to check the version, exports, declared types and optional peer requirements. When offline, use the package and documentation from an available verified checkout or local archive. If unavailable, describe what is needed before editing dependencies.
3. For plain HTML, copy `site/ui/lib` intact. Link `ui.css` once, load ES modules through a local HTTP server and place the interface inside `.rx2`. See `examples/index.html`.
4. For a bundler, use `npm pack ./site/ui/lib` at the checkout root and install the generated archive in the target project with its package manager. Verify the actual filename. Do not assume a registry release. Import `@remixxx/ui/ui.css` once. Use the public DOM entry points, or `@remixxx/ui/react` with React 19.
5. Choose an existing component and its tokens first. Respect declarations for controlled values, updates and disposal. Keep user data, actions and permissions in the host application.
6. Preserve accessible names, keyboard navigation, focus return, text contrast and disabled states. Test the target interface at narrow and wide widths in both themes. State which interactions and browsers were verified.
7. Run the host's build and relevant tests. Explain the version, source, edits and remaining limitations. Keep changes focused on the requested task.

For changes to the library itself, follow [Contributing](CONTRIBUTING.md). Keep examples independent of accounts, services and credentials.
