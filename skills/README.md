# Agent skills

Installable skills that let AI assistants use the content in this repository. A skill is a folder with a `SKILL.md` file of instructions the assistant follows.

## How this folder is organized

- `agreements/` — find, fill and draft standard agreements such as NDAs, SAFEs, cloud service and services agreements.
- `legal-explainers/` — explain state-by-state law (non-compete, data privacy) and prepare due diligence and sale-readiness reviews from source-cited material.
- `client-workflows/` — client work such as editing Word agreements, client email, transactional due diligence and Delaware franchise tax filings.
- `compliance/` — ISO 27001 and SOC 2 readiness and audit work.
- `internal/` — repository-maintenance skills, left out of the catalog and of default installs.

## How to install one

Install a skill by name, as described in [Install an agent skill](../docs/using-with-ai-agents.md#install-an-agent-skill). For example, to install the NDA skill:

```bash
npx skills add open-agreements/open-agreements --skill nda
```

## Where to start

The catalog lists each public skill and describes what it does: [Install an agent skill](../docs/reference/catalog.md#install-an-agent-skill). Review a skill before installing it; see [Skill security](../docs/skill-security.md).

## License

Skills under `legal-explainers/` carry their own `LICENSE` file inside each skill folder. Other skills may state their license in `SKILL.md`. See the [licensing reference](../docs/licensing.md) for project code and template rights.

Back to the [repository front page](../README.md).
