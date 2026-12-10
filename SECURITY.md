# Security Policy

## Supported versions

Security fixes are made to the latest published version of each package.

## Reporting a vulnerability

Please report suspected vulnerabilities through GitHub's private vulnerability advisory flow:

https://github.com/open-agreements/open-agreements/security/advisories/new

If GitHub advisories are not available to you, email steven@usejunior.com with a concise description, affected versions, reproduction steps, and any relevant proof of concept. We acknowledge reports as soon as we can and coordinate fixes through the private advisory when appropriate.

Please do not open a public GitHub issue for a suspected vulnerability until the issue has been assessed and any needed fix is available.

## In scope

- The `open-agreements` npm package.
- MCP server code under `packages/contract-templates-mcp/` and `packages/checklist-mcp/`.
- The template-fill pipeline.
- Signing utilities.

## Threat model for the local MCP server

The MCP servers in this repository (`contract-templates-mcp` and
`checklist-mcp`) run over stdio on your own machine, with your own file
permissions. They open no network listener.

The realistic risk is an AI client that has been steered by untrusted content
(for example, a document or web page it read) into asking a server to write a
DOCX to a path you did not intend, such as over an existing file.
`contract-templates-mcp` has two mitigations for its `fill_template` and
`create_apap_agreement_docx` tools:

- **No overwrite by default.** If anything already exists at the requested
  path, the call fails unless it passes `overwrite: true`. With
  `overwrite: true`, a successful call replaces the existing directory entry
  (by a rename) rather than writing through it, so a symlink at that path is
  not followed. The operating system may refuse to replace some entries (for
  example a link to a directory on Windows); the call then fails and the
  existing entry is left alone. Removing the temporary staging file after a
  failure is best-effort.
- **Optional output root.** Set `OPEN_AGREEMENTS_OUTPUT_ROOT` to a directory to
  restrict caller-supplied destinations to it, with symlinks in the parent
  path resolved. Relative paths resolve against that directory. The server
  still uses the system temporary directory for rendering, and for its default
  output when no path is given.

What this does not defend against:

- Another local process running with your permissions that changes the
  filesystem while a write is in progress, for example swapping a directory
  for a symlink after the check.
- A client, or you, choosing `overwrite: true` for a path inside the allowed
  area.
- `checklist-mcp`, which does not yet have these mitigations.

## Out of scope

- Template content quality or legal accuracy.
- Third-party AI providers.
- Vulnerabilities in user-supplied data.
- Upstream template sources, including Common Paper, Bonterms, Y Combinator, NVCA, and similar publishers.
