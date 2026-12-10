# @open-agreements/contract-templates-mcp

Local stdio MCP server for OpenAgreements template discovery and drafting.

## Scope

This package exposes local template tools over MCP:

- `list_templates`
- `get_template`
- `list_content` — enumerate all first-class content (templates, practice guides, reviewer
  checklists, law surveys) as one paginated catalog with stable `content_id`s, an optional
  `type` filter, and an optional substring `query`
- `get_content` — fetch one item by `content_id`: full canonical markdown plus provenance
  metadata for guides/checklists/surveys, or the full template definition for templates
- `fill_template`
- `get_apap_template` — export an eligible OpenAgreements-authored template as an APAP Template
- `create_apap_agreement_docx` — render APAP Concerto agreement data to a local DOCX path
- `get_forms_survey_evidence` — fetch a published forms-provider survey's evidence: a summary by
  default, or one requirement's evidence cells via `requirement_id`

**Discovery → retrieval flow**: call `list_content` (optionally filtered by `type`:
`template`, `practice_guide`, `checklist`, or `survey`) to discover stable IDs, then
`get_content` with a `content_id` to retrieve the full item. Templates are fillable
DOCX agreement forms; practice guides are source-cited legal explainers; checklists
are clause-by-clause reviewer checklists; surveys are state-by-state / worldwide
comparison matrices. The three markdown types are served from a local
`open-agreements` repository checkout (they are not shipped in this npm package);
when they are unavailable in the current runtime, `list_content` reports them under
`unavailable_types` with a reason rather than returning silently empty results.

It also exposes MCP **resources**: one resource per currently published
forms-provider survey evidence dataset (`resources/list` / `resources/read`).
The listing is discovered live from `openagreements.org/llms.txt` (the
upstream-gated public listing), so unlisted surveys are never exposed and no
survey slugs are hardcoded. Resource URIs are the canonical public URLs
(`https://openagreements.org/api/surveys/{topic}/forms-evidence`), reads return
the raw JSON payload (its top-level `asOf` field carries the review date, also
surfaced as `_meta.asOf`), and no authentication is required. Large surveys
approach 1 MB — prefer the `get_forms_survey_evidence` tool when only part of
the evidence is needed.

The APAP pilot is intentionally limited to the OpenAgreements-authored CIIAA.
The DOCX tool returns a file path rather than inline base64 so clients do not
need to decode or manually reconstruct binary attachments.

## Writing DOCX files (`output_path`, `overwrite`)

`fill_template` and `create_apap_agreement_docx` accept an optional `output_path`
and an optional boolean `overwrite` (default `false`).

- `output_path` must name a file (a path ending in a separator is rejected) and
  its parent directory must already exist; otherwise the call fails with
  `OUTPUT_PATH_INVALID`.
- If anything already exists at `output_path` (a file, a symlink, even a
  dangling one), the call fails with `OUTPUT_EXISTS` unless you pass
  `overwrite: true`. A directory is always an error.
- The DOCX is rendered in a private temporary directory first. If rendering
  fails, nothing is placed at `output_path`. Placement is then done in one of
  two ways:
  - without `overwrite`, an exclusive copy that fails if the name was created
    in the meantime;
  - with `overwrite`, a copy to a staging file (`.oa-<random>.tmp`) in the
    same directory followed by a rename onto `output_path`. A successful
    overwrite replaces the directory entry itself, so a symlink at
    `output_path` is replaced, not followed, and other hard links to the old
    file keep their contents. The operating system may refuse to replace some
    entries (for example a link to a directory on Windows); the call then fails
    and the existing entry is left alone. Removing the staging file after a
    failure is best-effort.
- Set the environment variable `OPEN_AGREEMENTS_OUTPUT_ROOT` to a directory to
  restrict caller-supplied destinations to it. A relative `output_path` then
  resolves against that directory (not the server's working directory), and
  the destination's parent directory, with symlinks resolved by the operating
  system, must be the root or inside it; otherwise the call fails with
  `OUTPUT_PATH_NOT_ALLOWED`. If the variable names something that is not an
  existing directory, calls that pass `output_path` fail with
  `OUTPUT_ROOT_INVALID`. When unset or empty, no containment check applies.
- The server still uses the system temporary directory for rendering, and for
  the output when `output_path` is omitted; `OPEN_AGREEMENTS_OUTPUT_ROOT` does
  not apply to those server-chosen paths.

```json
{
  "mcpServers": {
    "contract-templates-mcp": {
      "command": "npx",
      "args": ["-y", "@open-agreements/contract-templates-mcp"],
      "env": { "OPEN_AGREEMENTS_OUTPUT_ROOT": "/Users/me/Documents/contracts" }
    }
  }
}
```

## Local Run

From this repository:

```bash
npm run build:contract-templates-mcp
node packages/contract-templates-mcp/bin/open-agreements-contract-templates-mcp.js
```

## Gemini CLI Local MCP Example

```json
{
  "mcpServers": {
    "contract-templates-mcp": {
      "command": "npx",
      "args": ["-y", "@open-agreements/contract-templates-mcp"]
    }
  }
}
```
