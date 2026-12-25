---
jurisdiction: "Colorado"
slug: colorado
countryCode: US
content_packaged_at: "2026-12-24"
law_checked_through: "2026-11-28"
human_reviewed_at: null
next_review_due: "2027-05-27"
canonicalUrl: https://openagreements.org/practice-guides/privacy/us/colorado
license: CC BY 4.0
stale: false
---

> [!IMPORTANT]
> **Informational only — not legal advice.** This is a snapshot of an OpenAgreements practice guide,
> provided for general information. It is not legal advice, does not create an attorney-client
> relationship, and is not a substitute for a licensed attorney in the relevant jurisdiction.
> Laws change; verify against the canonical version before relying on it.
>
> **Canonical:** https://openagreements.org/practice-guides/privacy/us/colorado · **Snapshot as of:** 2026-12-24 · License: CC BY 4.0 · © openagreements.org

# Colorado Consumer Privacy Law (CPA)[^about]

The Colorado Privacy Act gives Colorado consumers rights over their personal data and imposes notice, universal-opt-out, contracting, and consent duties on controllers above defined thresholds, plus duties protecting minors online that apply at any size. It reaches nonprofits, is enforced by the Attorney General and district attorneys, has no general cure period, and provides no private right of action.


## At a glance

| Question | Colorado |
| --- | --- |
| **Law coverage** | Comprehensive law |
| **Summary** | If you do business in or target Colorado and meet the 100,000-consumer or 25,000 plus data-sale threshold, or you process any biometric data (nonprofits included in each case), the CPA requires applicable privacy safeguards, enforced by the Attorney General with no consumer lawsuits and no general cure period. Separate duties apply at any size to an online service that knows, or willfully disregards, that a user is a minor. |
| **Main law** | Colo. Rev. Stat. § 6-1-1304(1). |
| **Privacy policy required?** | Yes, for controllers that meet a CPA threshold: a reasonably accessible, clear, and meaningful notice with statutorily fixed contents |
| **Who does it cover?** | Controllers doing business in Colorado (or targeting Coloradans) that control or process the data of 100,000+ consumers a year, 25,000+ while deriving revenue from selling data; separately, controllers that control or process any amount of biometric identifiers or biometric data; duties protecting minors online apply at any size; nonprofits included; no revenue floor |
| **Can consumers sue?** | No |
| **Privacy policy rule** | Policy contents fixed by law |
| **Consent for sensitive data?** | Consent required first |
| **Browser opt-out signals?** | Must be honored |
| **Lawsuit detail** | No — the statute bars any private right of action |
| **Who enforces it?** | Colorado Attorney General and district attorneys |

## Does the Colorado Privacy Act apply to your business? {#comprehensive-privacy-law-coverage}

**Short answer.** It depends on data volume, not a general revenue floor — and unlike most states, nonprofits are not exempt. The CPA applies to a controller that does business in Colorado or targets Colorado residents and either controls or processes the personal data of 100,000 or more consumers in a year, or controls or processes 25,000 or more consumers' data while deriving revenue (or a discount) from selling personal data. It separately applies to a controller that controls or processes any amount of biometric identifiers or biometric data; the statute lists that trigger on its own, without repeating the Colorado business or targeting test [^stat-1304-apply]. A controller that qualifies only through the biometric trigger must comply only for the biometric identifiers or biometric data it collects and processes. A separate set of duties protects minors and has no size threshold: since October 1, 2025, it applies to a controller of any size that does business in Colorado or targets Colorado residents and offers an online service, product or feature to someone it actually knows, or willfully disregards, is a minor. Without the minor's consent, or a parent's or guardian's consent for a child, that controller may not use the minor's data for targeted advertising, sale, or profiling used for decisions with legal or similarly significant effects. Those limits do not apply to a service used by and under the direction of an educational entity, such as a learning management system [^co-minors-duties-any-size-controller] [^co-minors-online-service-limits] [^co-minors-consent-by-parent] [^co-minors-school-service-exception].

Two features make Colorado broader than the California or Texas models. First, there is no dollar revenue floor: the general duties turn on a consumer count plus a Colorado nexus, or on the separate biometric trigger, and the duties protecting minors need only the Colorado nexus and an online service offered to someone the controller knows, or willfully disregards, is a minor. Second, the CPA reaches nonprofit organizations, which several other state privacy laws carve out entirely. As with the other state regimes, a consumer is a Colorado resident acting in an individual or household context, not an employee or a business contact, and entity- and data-level exemptions (for GLBA, HIPAA, and FCRA-regulated data, among others) still apply.

## What must your Colorado privacy policy contain? {#privacy-policy-contents}

**Short answer.** The CPA imposes a duty of transparency: a controller must give consumers a reasonably accessible, clear, and meaningful privacy notice that lists the categories of personal data processed, the purposes of processing, how to exercise and appeal consumer rights, the categories shared with third parties, and the categories of third parties [^stat-1308-notice]. This notice duty applies to controllers that meet a CPA threshold. A smaller controller covered only by the rules protecting minors online does not owe this notice under the CPA.

For a template privacy policy, treat section 6-1-1308 as the content checklist. Two Colorado specifics go beyond the baseline list. If you process personal data for targeted advertising or sell it, the policy must disclose that and provide a clear, conspicuous opt-out method both inside the notice and in a separate, readily accessible location [^stat-1308-optout-disclosure]. And processing or selling sensitive data — or processing the personal data of a known child — requires consent, so the data practices the notice describes must line up with the consents the controller actually collects [^stat-1308-sensitive-consent]. Because the duty covers selling as well as processing, the consent a controller collects should cover any sale of sensitive data [^stat-1308-sensitive-consent].

## What must your contracts with processors say? {#vendor-contracts}

**Short answer.** Processing by a processor must be governed by a binding contract between the controller and the processor — so a data processing agreement is a statutory requirement. The contract must set out the processing instructions, including the nature and purpose of the processing [^stat-1305-contract].

Section 6-1-1305 then enumerates the rest of the required terms: the types of personal data and the duration of processing; a duty to delete or return the data at the controller's direction; an obligation to make available the information needed to demonstrate compliance; and a right to reasonable audits (or, alternatively, an annual independent audit report) [^stat-1305-contract]. A compliant template DPA tracks each of these, and no contract can relieve either party of the liabilities the CPA assigns to its role.

## Must you honor a universal opt-out signal? {#universal-opt-out}

**Short answer.** Yes. This is where Colorado is stricter than many states: since July 1, 2024, a controller that processes personal data for targeted advertising or sells it must let consumers opt out through a user-selected universal opt-out mechanism that meets the technical specifications the Attorney General has adopted [^stat-1306-uoom].

In practice that means honoring browser-level signals such as the Global Privacy Control, not just a website opt-out link — and the Attorney General maintains a public list of recognized mechanisms in the CPA Rules. The opt-out is one of a fuller set of consumer rights (access, correction, deletion, portability, and opt-out of targeted advertising, sale, and certain profiling), to which a controller must respond within 45 days. A template privacy program should wire the universal-opt-out handling into its consent and preference logic, not bolt it on as a static link.

## Can a consumer sue your business under the CPA? {#consumer-lawsuit}

**Short answer.** The CPA states that nothing in it provides a basis for a private right of action, so consumers cannot sue under it [^stat-1311-nopra]. Enforcement belongs exclusively to the Colorado Attorney General and district attorneys [^stat-1311-enforce].

One Colorado wrinkle raises the stakes: the CPA's general right-to-cure provision was repealed effective January 1, 2025, so a controller can no longer count on a guaranteed notice-and-cure window before an enforcement action [^stat-1311-general-cure-repealed]. A narrower cure window applies only to the minors' online-safety duties in sections 6-1-1305.5, 6-1-1308.5 and 6-1-1309.5: before enforcing those, the Attorney General or a district attorney must give notice and 60 days to cure where a cure is deemed possible, and that provision is itself repealed effective December 31, 2026 [^stat-1311-minors-cure]. Violations are deceptive trade practices subject to the Colorado Consumer Protection Act's penalties. The compliance posture, then, is to build the privacy notice, opt-out, and contracting controls in advance rather than relying on a cure period.

[^about]: By Steven Obiajulu, J.D. Published by [openagreements.org](https://openagreements.org). Last updated 2026-11-28. License: CC BY 4.0. Steven Obiajulu, J.D. is admitted in New York, not Colorado. This article synthesizes Colorado primary law and is not legal advice from a Colorado-admitted attorney. This article is for informational purposes only and does not create an attorney-client relationship. Source excerpts and linked materials belong to their owners. CC BY 4.0. Cite as Steven Obiajulu, *Colorado Consumer Privacy Law (CPA)*, OpenAgreements (last updated November 28, 2026), https://openagreements.org/practice-guides/privacy/us/colorado.

[^stat-1304-apply]: **Colo. Rev. Stat. § 6-1-1304** — "This part 13, other than sections 6-1-1305.5, 6-1-1308.5, and 6-1-1309.5, applies to a controller that: (I) (A) Conducts business in Colorado or produces or delivers commercial products or services that are intentionally targeted to residents of Colorado; and (B) Satisfies one or both of the following thresholds: controls or processes the personal data of one hundred thousand consumers or more during a calendar year; or derives revenue or receives a discount on the price of goods or services from the sale of personal data and processes or controls the personal data of twenty-five thousand consumers or more; or (II) Controls or processes any amount of biometric identifiers or biometric data regardless of the amount of biometric identifiers or biometric data controlled or processed annually; except that a controller that meets the qualifications of this subsection (1)(b) but does not meet the qualifications of subsection (1)(a) of this section shall comply with this part 13 only for the purposes of a biometric identifier or biometric data that the controller collects and processes;" *Colo. Rev. Stat. § 6-1-1304(1).* <https://olls.info/crs/crs2025-title-06.pdf>

[^co-minors-duties-any-size-controller]: **Colo. Rev. Stat. § 6-1-1304(1)(b)** — "Sections 6-1-1305.5, 6-1-1308.5, and 6-1-1309.5 to 6-1-1313 apply to a controller that conducts business in Colorado or delivers commercial products or services that are intentionally targeted to residents of Colorado." *Colo. Rev. Stat. § 6-1-1304(1)(b).* <https://olls.info/crs/crs2025-title-06.pdf>

[^co-minors-online-service-limits]: **Colo. Rev. Stat. § 6-1-1308.5** — "Unless a controller has obtained consent in accordance with subsection (3) of this section, a controller that offers any online service, product, or feature to a consumer whom the controller actually knows or willfully disregards is a minor shall not: (a) Process a minor's personal data: (I) For the purposes of: (A) Targeted advertising; (B) The sale of personal data; or (C) Profiling in furtherance of decisions that produce legal or similarly significant effects concerning a consumer;" *Colo. Rev. Stat. § 6-1-1308.5(2)(a).* <https://olls.info/crs/crs2025-title-06.pdf>

[^co-minors-consent-by-parent]: **Colo. Rev. Stat. § 6-1-1308.5(3)(a)** — "A controller shall not engage in the activities described in subsection (2) of this section unless the controller obtains: (I) The minor's consent; or (II) (A) If the minor is a child, the consent of the minor's parent or legal guardian. (B) A controller that complies with the verifiable parental consent requirements established in the ‘Children's Online Privacy Protection Act of 1998’, 15 U.S.C. sec. 6501 et seq., as amended, and the regulations, rules, guidance, and exemptions adopted pursuant to said act, as amended, is deemed to have satisfied any requirement to obtain parental consent under this subsection (3)(a)(II)." *Colo. Rev. Stat. § 6-1-1308.5(3)(a).* <https://olls.info/crs/crs2025-title-06.pdf>

[^co-minors-school-service-exception]: **Colo. Rev. Stat. § 6-1-1308.5(4)** — "Subsections (2)(a) and (2)(b) of this section do not apply to any service or application that is used by and under the direction of an educational entity, including a learning management system or a student engagement program." *Colo. Rev. Stat. § 6-1-1308.5(4).* <https://olls.info/crs/crs2025-title-06.pdf>

[^stat-1308-notice]: **Colo. Rev. Stat. § 6-1-1308** — "A controller shall provide consumers with a reasonably accessible, clear, and meaningful privacy notice that includes: (I) The categories of personal data collected or processed by the controller or a processor; (II) The purposes for which the categories of personal data are processed; (III) How and where consumers may exercise the rights pursuant to section 6-1-1306, including the controller's contact information and how a consumer may appeal a controller's action with regard to the consumer's request;" *Colo. Rev. Stat. § 6-1-1308(1)(a).* <https://olls.info/crs/crs2025-title-06.pdf>

[^stat-1308-optout-disclosure]: **Colo. Rev. Stat. § 6-1-1308** — "If a controller sells personal data to third parties or processes personal data for targeted advertising, the controller shall clearly and conspicuously disclose the sale or processing, as well as the manner in which a consumer may exercise the right to opt out of the sale or processing." *Colo. Rev. Stat. § 6-1-1308(1)(b).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1308-sensitive-consent]: **Colo. Rev. Stat. § 6-1-1308** — "A controller shall not process or sell a consumer's sensitive data without first obtaining the consumer's consent or, in the case of the processing of personal data concerning a known child, without first obtaining consent from the child's parent or lawful guardian." *Colo. Rev. Stat. § 6-1-1308(7).* <https://olls.info/crs/crs2025-title-06.pdf>

[^stat-1305-contract]: **Colo. Rev. Stat. § 6-1-1305** — "Processing by a processor must be governed by a contract between the controller and the processor that is binding on both parties and that sets out: (a) The processing instructions to which the processor is bound, including the nature and purpose of the processing; (b) The type of personal data subject to the processing, and the duration of the processing; (c) The requirements imposed by this subsection (5) and subsections (3) and (4) of this section; and (d) The following requirements: (I) At the choice of the controller, the processor shall delete or return all personal data to the controller as requested at the end of the provision of services, unless retention of the personal data is required by law; (II) (A) The processor shall make available to the controller all information necessary to demonstrate compliance with the obligations in this part 13; and (B) The processor shall allow for, and contribute to, reasonable audits and inspections by the controller or the controller's designated auditor. Alternatively, the processor may, with the controller's consent, arrange for a qualified and independent auditor to conduct, at least annually and at the processor's expense, an audit of the processor's policies and technical and organizational measures in support of the obligations under this part 13 using an appropriate and accepted control standard or framework and audit procedure for the audits as applicable. The processor shall provide a report of the audit to the controller upon request." *Colo. Rev. Stat. § 6-1-1305(5).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1306-uoom]: **Colo. Rev. Stat. § 6-1-1306** — "a controller that processes personal data for purposes of targeted advertising or the sale of personal data shall allow consumers to exercise the right to opt out of the processing of personal data concerning the consumer for purposes of targeted advertising or the sale of personal data pursuant to subsections (1)(a)(I)(A) and (1)(a)(I)(B) of this section by controllers through a user-selected universal opt-out mechanism that meets the technical specifications established by the attorney general pursuant to section 6-1-1313." *Colo. Rev. Stat. § 6-1-1306(1)(a)(IV)(B).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1311-nopra]: **Colo. Rev. Stat. § 6-1-1311** — "nothing in this part 13 shall be construed as providing the basis for, or being subject to, a private right of action for violations of this part 13 or any other law." *Colo. Rev. Stat. § 6-1-1311(1)(b).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1311-enforce]: **Colo. Rev. Stat. § 6-1-1311** — "the attorney general and district attorneys have exclusive authority to enforce this part 13 by bringing an action in the name of the state or as parens patriae on behalf of persons residing in the state to enforce this part 13 as provided in this article 1, including seeking an injunction to enjoin a violation of this part 13." *Colo. Rev. Stat. § 6-1-1311(1)(a).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1311-general-cure-repealed]: **Colo. Rev. Stat. § 6-1-1311 (2024 edition)** — "Prior to any enforcement action pursuant to subsection (1)(a) of this section, the attorney general or district attorney must issue a notice of violation to the controller if a cure is deemed possible. If the controller fails to cure the violation within sixty days after receipt of the notice of violation, an action may be brought pursuant to this section. This subsection (1)(d) is repealed, effective January 1, 2025." *Colo. Rev. Stat. § 6-1-1311(1)(d) (2024) (version effective until January 1, 2025).* <https://content.leg.colorado.gov/sites/default/files/images/olls/crs2024-title-06.pdf>

[^stat-1311-minors-cure]: **Colo. Rev. Stat. § 6-1-1311** — "Prior to any enforcement action pursuant to subsection (1)(a) of this section to enforce section 6-1-1305.5, 6-1-1308.5, or 6-1-1309.5, the attorney general or district attorney must issue a notice of violation to the controller if a cure is deemed possible. If the controller fails to cure the violation within sixty days after receipt of the notice of violation, an action may be brought pursuant to this section. This subsection (1)(d)(II) is repealed, effective December 31, 2026." *Colo. Rev. Stat. § 6-1-1311(1)(d)(II).* <https://olls.info/crs/crs2025-title-06.pdf>
