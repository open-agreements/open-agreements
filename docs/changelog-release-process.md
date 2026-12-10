---
title: Changelog & Release Process
description: How release notes are generated and maintained on GitHub Releases
section: Reference
---

# Changelog & Release Process

## Goals

- Keep release history public and easy to audit.
- Minimize manual publishing work.
- Use one canonical source of truth for release notes.

## Commit Message Standard

All pull request commits should follow Conventional Commits:

```text
type(scope): short summary
```

Examples:

- `feat(cli): add templates --json filter`
- `fix(site): handle missing template previews`
- `docs(trust): clarify hosted connector data flow`

Allowed types include:

- `feat`
- `fix`
- `docs`
- `chore`
- `refactor`
- `test`
- `build`
- `ci`
- `perf`
- `revert`

## Release Workflow

1. Merge approved PRs into `main`.
2. Run `node scripts/bump_version.mjs <new-version>` and merge the version-bump
   PR to `main`. The `Auto-tag release` workflow then pushes the matching
   `vX.Y.Z` tag automatically (manual fallback: `git tag vX.Y.Z && git push
   origin vX.Y.Z`).
3. The tag push triggers the release workflow, which will:
   - publish the npm package suite with trusted OIDC provenance, including both `open-agreements` and `@open-agreements/open-agreements`,
   - publish `server.json` to the official MCP registry (`io.github.open-agreements/open-agreements`) so the registry's `isLatest` tracks npm,
   - create a GitHub Release with auto-generated notes (if one does not exist),
   - attach the versioned template snapshot tarball.

> **Corrected 2026-09-04.** This page previously said the tag workflow deployed
> production to Vercel. The current `release.yml` does not deploy Vercel. A
> separate main-push workflow dispatches OpenAgreements updates to
> `UseJunior/dev-website`.
4. GitHub Releases is the public changelog surface for published notes:
   - `https://github.com/open-agreements/open-agreements/releases`

## Retired Packages

- `@open-agreements/contracts-workspace-mcp` (last published version 0.10.3) and
  `@open-agreements/contracts-workspace` (never published to npm) are no longer
  maintained and were removed from this repository in December 2026. The npm
  package is marked deprecated; existing installs keep working but receive no
  updates.
- `@open-agreements/checklist-mcp` (last published version 0.10.3) and the
  `open-agreements checklist` CLI commands it shared code with were removed
  from this repository in December 2026. Existing installs of the npm package
  keep working but receive no updates. The closing-checklist template still
  fills through `open-agreements fill` and the `fill_template` MCP tool.

## Skills Directory Publishing

`Smithery` and `ClawHub` are published through the manual GitHub Actions workflow
`Publish Skills Directories`. This is intentionally separate from the npm release
tag flow because skill directory publishing changes public listings and scanner
surfaces.

### Workflow inputs

- `target`: `smithery`, `clawhub`, or `both`
- `scope`: `changed`, `selected`, or `all`
- `selected_skills`: comma-separated slugs when `scope=selected`
- `base_ref`: git base ref for `scope=changed` (defaults to `HEAD^`)
- `clawhub_changelog`: optional changelog text for ClawHub updates
- `dry_run`: defaults to `true` for a safe preview

### Required secrets

- `SMITHERY_API_KEY`: service or restricted token for Smithery publishing
- `CLAWHUB_TOKEN`: token for `clawhub login --token ... --no-browser`

### How skill versions are chosen

The workflow reads each skill's `metadata.version` directly from
`skills/<slug>/SKILL.md` and passes that version to ClawHub. Do not hand-edit a
separate registry version file.

### Operational notes

- Merge the skill changes to `main` first, then run the workflow from the main
  branch.
- Use `dry_run=true` first when publishing a new batch.
- `skills.sh` is **not** a direct CI publish target. Treat it as a
  discovery/indexing surface rather than a registry with a supported publish API.

## Local Preview

```bash
npm run build:site
```

This repo no longer renders a public changelog page in `_site/`. Review published notes on `https://github.com/open-agreements/open-agreements/releases`, and use `npm run build:site` only to verify the thin protocol-host output still builds cleanly.

## Editing Release Notes

If a published note needs adjustment, edit the GitHub Release body. The Releases page updates there directly; no site rebuild is required.
