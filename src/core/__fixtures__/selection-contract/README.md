# Frozen fixtures: selection-contract unit tests

`templates/` below is a byte-for-byte copy of two whole template segments from
the repository's live `templates/` folder, taken with `git archive` at commit
`3f24fb1eb3e4911dcb232dba716fc3897a0df6cc` on `main`:

| Fixture folder | Copy of | License (from each template's `metadata.yaml`) |
| --- | --- | --- |
| `templates/common-paper-cc-by-4.0/` (23 templates) | `templates/common-paper-cc-by-4.0/` | `CC-BY-4.0` |
| `templates/bonterms-cc0-1.0/` (2 templates) | `templates/bonterms-cc0-1.0/` | `CC0-1.0` |

The layout mirrors the live tree (`templates/<segment>/<slug>/`), so
`fixtureTemplate(segment, slug)` in
`integration-tests/helpers/selection-contract-templates.ts` resolves any of them.

These copies are **frozen on purpose**: the unit tests in
`src/core/selection-contract*.test.ts` and
`scripts/thirdparty-reference-inputs.test.ts` read only these copies, so the
automated content sync cannot break them. Do not auto-sync, regenerate or
refresh them with the live templates. Change them only by hand, together with
the tests that depend on them. Whether the live templates still satisfy the
selection contract is checked separately by
`npm run check:selection-contract-live`.

They are test inputs, not published templates: they are not discovered,
listed, validated or packaged as templates.

## Attribution

The Common Paper documents are licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Each copied `metadata.yaml`
keeps its `attribution_text` unchanged, for example "Based on the Common Paper
Mutual NDA, available at https://commonpaper.com. Licensed under CC BY 4.0.
Copyright Common Paper, Inc." The copies are unmodified.

The Bonterms documents are made available under CC0 1.0
(https://creativecommons.org/publicdomain/zero/1.0/); their `attribution_text`
is kept as well.
