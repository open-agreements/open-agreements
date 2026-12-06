---
type: Practice Guide
title: Token economics for legal teams
description: >-
  How legal teams should budget AI token usage, compare API and seat pricing,
  assess long-context costs, and account for privilege controls.
resource: >-
  https://openagreements.org/practice-guides/ai-vendors/token-economics-for-legal-teams
timestamp: '2026-04-20'
tags:
  - ai-vendors
  - token-economics-for-legal-teams
---

# Token economics for legal teams[^about]

How legal teams should budget AI token usage, compare API and seat pricing, assess long-context costs, and account for privilege controls.

## How should legal teams budget for AI token usage? {#budget-legal-ai-token-usage}

**Short answer.** It depends on workflow design more than lawyer headcount. Budget around document-heavy review, long-context use, repeated agent steps, and governance overhead, then treat token counts as one cost input rather than the whole product.

The safest reading of the source set is that `40 million tokens per month` is plausible, but not average. It looks more like an active-team or power-user benchmark than a median for legal departments generally. What drives the bill is not team size by itself. It is workflow architecture: long-context review, document-heavy retrieval, repeated agentic steps, and the ratio between cheap input and expensive output. [^openai-api-pricing][^claude-api-docs-pricing] That is why API usage can remain inexpensive for light users and jump quickly for teams running contracts, diligence, investigations, or large-record analysis through production systems. Seat pricing, in turn, is usually buying predictability, workflow packaging, proprietary content, and governance, not just tokens. [^metronome-harvey-pricing-index][^elephas-legal-ai-tools-pricing-comparison-2026-w]

There is no token statute in the source set. No court or regulator surfaced here telling legal teams how many tokens they may buy, or what a normal month looks like. The law attaches one step later, when token usage represents confidential legal work moving through third-party systems. At that point the familiar duties reappear: competence, confidentiality, supervision, client communication, and billing discipline. [^aba-formal-opinion-512-genai-ethical-duties][^new-york-city-bar-association-current-ethics-opi]

That matters economically. More tokens usually mean more prompts, more model outputs, more logs, and more opportunities for privileged or client-sensitive text to leave the lawyer's desktop and enter a vendor environment. The source set's ethics materials do not convert that into a numeric ceiling. They do make clear that scaling usage does not weaken the underlying duties. It widens the surface area on which those duties have to hold. [^aba-formal-opinion-512-genai-ethical-duties][^new-york-city-bar-association-current-ethics-opi]

## Is 40 million tokens per month normal for a legal team? {#forty-million-tokens-legal-team-average}

**Short answer.** Probably not as an average, but it is a realistic planning case for an active legal team. Treat it as a benchmark for heavy workflows, not as a default for every department.

The law-firm commentary is more useful on workflow than on averages. Freshfields describes litigation and investigations work as a large-record synthesis problem. In its framing, generative AI can "generate a detailed chronology from a lengthy complaint or thousands of pages of client documents"[^freshfields-three-key-ways-that-generative-ai-is]. That is almost a definition of high-input token burn. It is not hard to see how a single investigation week could consume more tokens than a month of casual chat use. [^freshfields-three-key-ways-that-generative-ai-is]

Buchalter and Perkins Coie describe the transactional side differently, but the economic implication is similar. Buchalter says "a single AI-enabled product or business practice can implicate intellectual property ownership, data rights, privacy compliance"[^buchalter-artificial-intelligence-issues-for-tra] and several other legal domains at once. Perkins Coie's point is that generative AI changes synthesis inside negotiations and deal work, not just the drafting margin. [^buchalter-artificial-intelligence-issues-for-tra][^perkins-coie-the-surprising-impact-of-generative] The result is steadier, repeated consumption: not one giant burst, but many medium-sized document reviews, summaries, clause comparisons, and iterative redlines.

The first consequence is that budgeting by lawyer is too crude. The right unit is workflow. A lawyer using AI as faster autocomplete will barely register. A lawyer using long-context tools to summarize a complaint, compare a 50-page contract to a playbook, extract issues from a diligence room, and then draft a memo from the result is running a small compute pipeline whether anyone calls it that or not. [^freshfields-three-key-ways-that-generative-ai-is]

The second consequence is that adoption curves translate into spend curves faster than many legal budgets assume. LawSites reported in March 2026 that legal-professional AI adoption had risen to 69%, up from 31% a year earlier. A separate 2026 study reported 81% adoption in-house against 55% in private practice. [^lawsites-ai-adoption-among-legal-professionals-h][^pr-newswire-new-study-finds-ai-is-addressing-the] Once usage becomes normal, the question stops being whether the team uses AI and becomes what kind of AI use it has normalized. That is where `40 million tokens per month` becomes a useful anchor. Not because every small team will land there, but because an active team could get there without doing anything exotic.

The source set does not justify treating `40 million` as a median. It does justify treating it as a real planning case. Harvey's own materials describe a minority of `power users` producing outsized value and time savings. Freshfields, Buchalter, and Mayer Brown describe the kinds of work that create those users: investigations, document-heavy synthesis, iterative transaction support, and large matter files. So `40 million` is probably best understood as an active-team benchmark that can be too high for light users and too low for burst months in litigation, diligence, or investigation-heavy periods. [^freshfields-three-key-ways-that-generative-ai-is][^buchalter-artificial-intelligence-issues-for-tra][^mayer-brown-m-a-discovery-in-the-ai-era-generati]

The source set supports it as a plausible planning case for a small but active team. It does not support treating it as a cross-market average. With only one canonical report on this slug, and with some of that report's distributional claims resting on thin support, we think the honest framing is narrower: `40 million` is real enough to budget around, but too high to call normal without more evidence.

## Why can API tokens cost less than enterprise legal AI seats? {#api-tokens-versus-legal-ai-seats}

**Short answer.** Usually because enterprise seats bundle workflow, security, support, content, permissions, and predictable procurement. Raw API token math can look cheap while the operational build still carries real legal and governance cost.

The third consequence is that raw compute is often the wrong comparison point. Provider pricing in the source set shows the shape clearly. OpenAI prices cached input far below fresh input, and both far below output. Anthropic also charges materially more for output than input. [^openai-api-pricing-2][^claude-api-docs-pricing-2] On the report's simplified blend, `40 million tokens` works out to roughly `$160` of monthly raw compute. The exact figure will move with model choice, output ratio, and caching, but even a materially higher real-world mix leaves a wide gap between inference cost and a handful of legal-AI enterprise seats. Enterprise seat pricing is usually not a token break-even story. It is a bundle story: verified workflow, legal content, permissions, auditability, customer support, and data-handling commitments. [^metronome-harvey-pricing-index-2][^elephas-legal-ai-tools-pricing-comparison-2026-w-2]

That is why the build-versus-buy argument gets distorted when it is framed as `API cost versus seat cost`. The cheaper side in raw tokens can still be the more expensive side in governance if the in-house team has to assemble retrieval, prompt controls, review checkpoints, logging, vendor management, and support on its own. The opposite is also true. Buying seats for a lightly engaged team can convert a cheap variable cost into a fixed annual spend that never gets used. In both cases the economic mistake is the same: treating tokens as the whole product. [^ironclad-the-reality-of-ai-agents-in-legal-opera][^openai-api-pricing-2][^claude-api-docs-pricing-2]

Pure compute math pushes the threshold much farther out than vendor pricing suggests. But seat products are not selling raw inference; they are selling workflow, content, security, and predictability. [^openai-api-pricing-2][^claude-api-docs-pricing-2][^metronome-harvey-pricing-index-2][^elephas-legal-ai-tools-pricing-comparison-2026-w-2] The unsettled piece is how much of that bundle an in-house team really needs once usage becomes routine rather than experimental.

## Do long-context AI tools save money or waste tokens in legal work? {#long-context-ai-tools-legal-token-costs}

**Short answer.** Whether long-context tools save money depends on the task, because full-text context can outperform retrieval while longer inputs can degrade reasoning and add token cost. [^li-long-context-outperforms-rag-on-average][^arxiv-same-task-more-tokens-the-impact-of-input][^law-co-token-budgeting-in-deep-legal-agent-chain]

The fourth consequence is that architecture silently changes the bill. General long-context benchmarks find that, with enough resources, giving a model the full text tends to beat retrieval on average, although many models perform well over less context than they advertise. [^li-long-context-outperforms-rag-on-average][^ruler-effective-context-shorter-than-claimed] Other technical material in the source set argues that overstuffed prompts degrade reasoning and waste spend. [^law-co-token-budgeting-in-deep-legal-agent-chain][^arxiv-same-task-more-tokens-the-impact-of-input] The practical point is not that one side has won. It is that token budgets are downstream from system design. Two legal teams can buy the same model and end the month with very different bills depending on how much text they retrieve, how often they re-run tasks, and how many invisible steps the system inserts in the background.

General benchmark research leans toward more context when resources allow. Technical materials cited in the source set argue that longer prompts can degrade reasoning and inflate cost. [^li-long-context-outperforms-rag-on-average][^law-co-token-budgeting-in-deep-legal-agent-chain][^arxiv-same-task-more-tokens-the-impact-of-input] Perhaps both are true. For some legal workflows, more context could improve accuracy up to a point and then turn into noise. The break point is not settled in this source set.

## How much does privilege risk change legal AI architecture costs? {#privilege-governance-cost-ai-architecture}

**Short answer.** It depends, but enough to affect vendor and architecture choices. Consumer tools, weak retention terms, hidden agent steps, and poor auditability can make a cheap deployment more expensive once privilege and discovery risk are priced in.

The source set also points to early 2026 privilege and work-product disputes. In Warner v. Gilbarco, a federal magistrate judge treated generative AI programs as tools, not persons, and declined to compel discovery into a party's internal AI-assisted analysis, reasoning that work-product protection is not waived absent disclosure to an adversary. [^warner-v-gilbarco-tools-not-persons] In United States v. Heppner, by contrast, a court held that a defendant's use of a consumer AI platform defeated any reasonable expectation of confidentiality, because the provider's privacy policy let it retain, train on, and disclose user inputs to third parties. [^us-v-heppner-consumer-ai-confidentiality] These are recent district-court rulings rather than settled doctrine, but they point to the same economic conclusion: cheaper or more convenient architecture can carry a different privilege story than enterprise-grade deployment.

The discovery consequence shows up most clearly in Mayer Brown. Its warning is simple: prompts and outputs generated during deals can become later litigation material. [^mayer-brown-m-a-discovery-in-the-ai-era-generati-2] Baker Donelson and Skadden extend the same concern into agentic systems and governance. Once legal teams move from chat interfaces to tools that orchestrate multiple steps, pull data across systems, and act with partial autonomy, the spend question stops being just about inference cost. It becomes a question about liability allocation, auditability, and whether the company or the vendor owns the bad outcome when the chain misfires. [^baker-donelson-2026-ai-legal-forecast-from-innov][^skadden-no-loopholes-for-ai-putting-legal-guardr][^ironclad-the-reality-of-ai-agents-in-legal-opera-2]

The fifth consequence is that official ledgers can be wrong in both directions. They can understate usage because lawyers still use consumer tools outside procurement. They can also understate compute because agentic products perform retries, checks, summaries, and logging that the end user never experiences as separate actions. [^zylo-ai-pricing-what-s-the-true-ai-cost-for-busi][^north-carolina-bar-association-beyond-the-ban-wh][^ironclad-the-reality-of-ai-agents-in-legal-opera-2] So the quietest token cost may be the least visible one: shadow use on the low end, orchestration overhead on the high end.

These early 2026 rulings suggest that enterprise deployment and consumer deployment may not be treated the same way. [^warner-v-gilbarco-tools-not-persons][^us-v-heppner-consumer-ai-confidentiality] If that holds, then the cheapest apparent path could be more expensive once confidentiality, retention, and discovery consequences are priced in. We think that remains unsettled enough to hedge, but not unsettled enough to ignore.



[^about]: By Steven Obiajulu, J.D. Published by [openagreements.org](https://openagreements.org). Last updated 2026-04-20. License: CC BY 4.0. Steven Obiajulu, J.D. edits this topic article for Federal + multi-state coverage. It synthesizes legal sources and is not legal advice. This article is for informational purposes only and does not create an attorney-client relationship. Source excerpts and linked materials belong to their owners. CC BY 4.0. Cite as Steven Obiajulu, *Token economics for legal teams*, OpenAgreements (last updated April 20, 2026), https://openagreements.org/practice-guides/ai-vendors/token-economics-for-legal-teams.

[^openai-api-pricing]: **OpenAI API Pricing** — "Regional processing (data residency) endpoints are charged a 10% uplift for" *OpenAI API Pricing.* <https://developers.openai.com/api/docs/pricing>

[^claude-api-docs-pricing]: **Claude API Docs, Pricing** — "Prompt caching reduces costs and latency by reusing previously processed portions of your prompt across API calls." *Claude API Docs, Pricing.* <https://platform.claude.com/docs/en/about-claude/pricing>

[^metronome-harvey-pricing-index]: **Metronome, Harvey Pricing Index** — "Harvey operates a fully opaque enterprise pricing model with per-seat billing confirmed through official legal documentation." *Metronome, Harvey Pricing Index.* <https://metronome.com/pricing-index/harvey>

[^elephas-legal-ai-tools-pricing-comparison-2026-w]: **Elephas, Legal AI Tools Pricing Comparison 2026: What Every Tool Actually Costs** — "The reality is that legal AI pricing in 2026 ranges from $9.99/month to $1,000+/month—a 100x difference." *Elephas, Legal AI Tools Pricing Comparison 2026: What Every Tool Actually Costs.* <https://elephas.app/resources/legal-ai-tools-pricing-comparison>

[^aba-formal-opinion-512-genai-ethical-duties]: **ABA Formal Opinion 512, Generative Artificial Intelligence Tools** — "To ensure clients are protected, lawyers using generative artificial intelligence tools must fully consider their applicable ethical obligations, including their duties to provide competent legal representation, to protect client information, to communicate with clients, to supervise their employees and agents, to advance only meritorious claims and contentions, to ensure candor toward the tribunal, and to charge reasonable fees." *ABA Comm. on Ethics & Pro. Resp., Formal Op. 512 (2024).* <https://www.americanbar.org/content/dam/aba/administrative/professional_responsibility/ethics-opinions/aba-formal-opinion-512.pdf>

[^new-york-city-bar-association-current-ethics-opi]: **New York City Bar Association, Current Ethics Opinions and Reports Related to Generative Artificial Intelligence (May 2025)** — "Lawyers’ use of generative artificial intelligence in connection with the practice of law triggers numerous ethical duties that may arise depending on the nature of the use." *New York City Bar Association, Current Ethics Opinions and Reports Related to Generative Artificial Intelligence (May 2025).* <https://www.nycbar.org/wp-content/uploads/2025/05/20221469-AnalysisEthicsGuidanceAI.pdf>

[^freshfields-three-key-ways-that-generative-ai-is]: **Freshfields commentary** — "generate a detailed chronology from a lengthy complaint or thousands of pages of client documents" *Freshfields, Three Key Ways that Generative AI is Changing Litigation and Investigations Work Today.* <https://www.freshfields.com/en/our-thinking/blogs/a-fresh-take/three-key-ways-that-generative-ai-is-changing-litigation-and-investigations-work-102mnuk>

[^buchalter-artificial-intelligence-issues-for-tra]: **Buchalter commentary** — "a single AI-enabled product or business practice can implicate intellectual property ownership, data rights, privacy compliance" *Buchalter, Artificial Intelligence Issues for Transactional Law Practice.* <https://www.buchalter.com/insights/artificial-intelligence-issues-for-transactional-law-practice/>

[^perkins-coie-the-surprising-impact-of-generative]: **Perkins Coie commentary** — "one clearly needs to be an experienced practitioner to identify when the model is going off course or is providing a ‘close, but not quite correct’ or fictitious response." *Perkins Coie, The Surprising Impact of Generative AI on Transactional Lawyer Practices.* <https://perkinscoie.com/insights/blog/surprising-impact-generative-ai-transactional-lawyer-practices>

[^lawsites-ai-adoption-among-legal-professionals-h]: **LawSites, AI Adoption Among Legal Professionals Has More Than Doubled in a Year** — "Nearly seven in 10 legal professionals now use generative AI tools for work — a figure that more than doubled in a single year" *LawSites, AI Adoption Among Legal Professionals Has More Than Doubled in a Year.* <https://www.lawnext.com/2026/03/ai-adoption-among-legal-professionals-has-more-than-doubled-in-a-year-new-8am-report-finds-but-firms-lag-far-behind-individual-practitioners.html>

[^pr-newswire-new-study-finds-ai-is-addressing-the]: **PR Newswire, New Study Finds AI is Addressing The Human Issues in Legal** — "96% of those using AI said it has helped achieve business objectives more efficiently, with a majority of respondents saying it has improved the speed (72%) and quality (60%) of their work." *PR Newswire, New Study Finds AI is Addressing The Human Issues in Legal.* <https://www.prnewswire.com/news-releases/new-study-finds-ai-is-addressing-the-human-issues-in-legal-burnout-communication-and-career-opportunities-302477530.html>

[^mayer-brown-m-a-discovery-in-the-ai-era-generati]: **Mayer Brown commentary** — "The development of jurisprudence concerning AI’s implications for the attorney-client privilege and attorney work product doctrines lags behind the dramatic rise of AI’s use in connection with deal-making." *Mayer Brown, M&A Discovery in the AI Era: Generative AI Communications and Outputs May Become Litigation Ammunition.* <https://www.mayerbrown.com/en/insights/publications/2026/03/ma-discovery-in-the-ai-era-generative-ai-communications-and-outputs-may-become-litigation-ammunition>

[^openai-api-pricing-2]: **OpenAI API Pricing** — "Regional processing (data residency) endpoints are charged a 10% uplift for" *OpenAI API Pricing.* <https://developers.openai.com/api/docs/pricing>

[^claude-api-docs-pricing-2]: **Claude API Docs, Pricing** — "Prompt caching reduces costs and latency by reusing previously processed portions of your prompt across API calls." *Claude API Docs, Pricing.* <https://platform.claude.com/docs/en/about-claude/pricing>

[^metronome-harvey-pricing-index-2]: **Metronome, Harvey Pricing Index** — "Harvey operates a fully opaque enterprise pricing model with per-seat billing confirmed through official legal documentation." *Metronome, Harvey Pricing Index.* <https://metronome.com/pricing-index/harvey>

[^elephas-legal-ai-tools-pricing-comparison-2026-w-2]: **Elephas, Legal AI Tools Pricing Comparison 2026: What Every Tool Actually Costs** — "The reality is that legal AI pricing in 2026 ranges from $9.99/month to $1,000+/month—a 100x difference." *Elephas, Legal AI Tools Pricing Comparison 2026: What Every Tool Actually Costs.* <https://elephas.app/resources/legal-ai-tools-pricing-comparison>

[^ironclad-the-reality-of-ai-agents-in-legal-opera]: **Ironclad, The Reality of AI Agents in Legal Operations Today** — "Implement tiered human oversight that allows agents to handle routine contract tasks autonomously while requiring attorney review for flagged deviations or high-risk agreements." *Ironclad, The Reality of AI Agents in Legal Operations Today.* <https://ironcladapp.com/resources/articles/the-reality-of-ai-agents-in-legal-operations-today>

[^li-long-context-outperforms-rag-on-average]: **Li et al., Retrieval Augmented Generation or Long-Context LLMs? (arXiv 2024)** — "Results reveal that when resourced sufficiently, LC consistently outperforms RAG in terms of average performance." *Zhuowan Li, Cheng Li, Mingyang Zhang, Qiaozhu Mei & Michael Bendersky, Retrieval Augmented Generation or Long-Context LLMs? A Comprehensive Study and Hybrid Approach, arXiv:2407.16833 (2024).* <https://arxiv.org/abs/2407.16833>

[^arxiv-same-task-more-tokens-the-impact-of-input]: **arXiv, Same Task, More Tokens: the Impact of Input Length on the Reasoning Performance of Large Language Models** — "Our findings show a notable degradation in LLMs’ reasoning performance at much shorter input lengths than their technical maximum." *arXiv, Same Task, More Tokens: the Impact of Input Length on the Reasoning Performance of Large Language Models.* <https://arxiv.org/html/2402.14848v1>

[^law-co-token-budgeting-in-deep-legal-agent-chain]: **Law.co, Token Budgeting in Deep Legal Agent Chains** — "The deeper the chain, the more tokens you burn and the more money—plus risk—you take on. Much like a litigation team needs a budget for billable hours, a well-designed AI workflow needs a token budget." *Law.co, Token Budgeting in Deep Legal Agent Chains.* <https://law.co/blog/token-budgeting-in-deep-legal-agent-chains>

[^ruler-effective-context-shorter-than-claimed]: **Hsieh et al., RULER: What's the Real Context Size of Your Long-Context Language Models? (arXiv 2024)** — "While these models all claim context sizes of 32K tokens or greater, only half of them can maintain satisfactory performance at the length of 32K." *Cheng-Ping Hsieh et al., RULER: What's the Real Context Size of Your Long-Context Language Models?, arXiv:2404.06654 (2024).* <https://arxiv.org/abs/2404.06654>

[^warner-v-gilbarco-tools-not-persons]: **Warner v. Gilbarco, Inc. (E.D. Mich.)** — "And ChatGPT (and other generative AI programs) are tools, not persons, even if they may have administrators somewhere in the background." *Warner v. Gilbarco, Inc., No. 2:24-cv-12333, 2026 WL 373043 (E.D. Mich. Feb. 10, 2026).* <https://storage.courtlistener.com/recap/gov.uscourts.mied.379552/gov.uscourts.mied.379552.94.0.pdf>

[^us-v-heppner-consumer-ai-confidentiality]: **United States v. Heppner (S.D.N.Y.)** — "For these reasons, Heppner could have had no ‘reasonable expectation of confidentiality in his communications’ with Claude." *United States v. Heppner, No. 25 Cr. 503 (JSR), 2026 WL 436479, ECF No. 27 (S.D.N.Y. Feb. 17, 2026).* <https://storage.courtlistener.com/recap/gov.uscourts.nysd.652138/gov.uscourts.nysd.652138.27.0.pdf>

[^mayer-brown-m-a-discovery-in-the-ai-era-generati-2]: **Mayer Brown commentary** — "The development of jurisprudence concerning AI’s implications for the attorney-client privilege and attorney work product doctrines lags behind the dramatic rise of AI’s use in connection with deal-making." *Mayer Brown, M&A Discovery in the AI Era: Generative AI Communications and Outputs May Become Litigation Ammunition.* <https://www.mayerbrown.com/en/insights/publications/2026/03/ma-discovery-in-the-ai-era-generative-ai-communications-and-outputs-may-become-litigation-ammunition>

[^baker-donelson-2026-ai-legal-forecast-from-innov]: **Baker Donelson commentary** — "Organizations should audit their use of generative AI tools to distinguish between input risks from data scraping and output risks from generating infringing content." *Baker Donelson, 2026 AI Legal Forecast: From Innovation to Compliance.* <https://www.bakerdonelson.com/2026-ai-legal-forecast-from-innovation-to-compliance>

[^skadden-no-loopholes-for-ai-putting-legal-guardr]: **Skadden commentary** — "Using artificial intelligence to perform a task doesn’t exempt you from the regulations that already govern that task." *Skadden, No Loopholes for AI: Putting Legal Guardrails on Your Company's Use of AI.* <https://www.skadden.com/insights/publications/2026/02/the-informed-board/no-loopholes-for-ai>

[^ironclad-the-reality-of-ai-agents-in-legal-opera-2]: **Ironclad, The Reality of AI Agents in Legal Operations Today** — "Implement tiered human oversight that allows agents to handle routine contract tasks autonomously while requiring attorney review for flagged deviations or high-risk agreements." *Ironclad, The Reality of AI Agents in Legal Operations Today.* <https://ironcladapp.com/resources/articles/the-reality-of-ai-agents-in-legal-operations-today>

[^zylo-ai-pricing-what-s-the-true-ai-cost-for-busi]: **Zylo, AI Pricing: What's the True AI Cost for Businesses in 2026?** — "Consumption-based pricing and AI add-ons make budgets harder to predict and control." *Zylo, AI Pricing: What's the True AI Cost for Businesses in 2026?.* <https://zylo.com/blog/ai-cost/>

[^north-carolina-bar-association-beyond-the-ban-wh]: **North Carolina Bar Association, Beyond the Ban: Why Your Law Firm Needs a Realistic AI Policy in 2026** — "A robust AI use policy is vital for balancing innovation with responsibility." *North Carolina Bar Association, Beyond the Ban: Why Your Law Firm Needs a Realistic AI Policy in 2026.* <https://www.ncbar.org/2026/01/13/beyond-the-ban-why-your-law-firm-needs-a-realistic-ai-policy-in-2026/>

[Directory index](index.md)
