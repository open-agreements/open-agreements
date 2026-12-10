import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

// Counts the practice guides that cite primary law, for the README.
//
// A "guide" is a markdown file under practice-guides/ whose front matter
// `type` is "Practice Guide" or "State Law Practice Guide". index.md / log.md
// (no front matter), topic landing pages ("Law Topic") and the privacy-policy
// phrase library ("Requirement Phrasing Library" / "Requirement Preferred
// Phrasing") are not guides.
//
// The guides carry no structured citation field, so the signal is the source
// footnotes: a guide "cites primary law" when at least one footnote definition
// (other than [^about]) ends in a link to a host that publishes statutes,
// regulations or cases (government, legislature and court sites, and the
// standard free law reporters). The host is used rather than the citation text
// because citation styles vary too much across jurisdictions to match reliably.

const GUIDE_TYPES = new Set(["Practice Guide", "State Law Practice Guide"]);

const PRIMARY_LAW_HOST =
  /(^|\.)gov(\.[a-z]{2})?$|\.gov\.[a-z]{2}$|\.gc\.ca$|\.europa\.eu$|courtlistener|cornell\.edu|legis|legislat|senate|revisor|austlii|caselaw|court|codes?\.|statute|ecfr|govinfo|leg\.|\.leg\b|capitol|bailii|canlii|legifrance|gesetze|laws-lois|nmonesource|olls\.info|justia|findlaw|lawphil/;

const FRONT_MATTER_TYPE = /^---\n(?:[\s\S]*?\n)?type: (.*)\n/;
const FOOTNOTE_URL = /^\[\^([^\]]+)\]: .*<(https?:\/\/[^>\s]+)>\s*$/gm;

function listMarkdown(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMarkdown(path));
    else if (entry.name.endsWith(".md")) out.push(path);
  }
  return out;
}

function citesPrimaryLaw(text) {
  for (const [, id, url] of text.matchAll(FOOTNOTE_URL)) {
    if (id === "about") continue;
    let host;
    try {
      host = new URL(url).hostname;
    } catch {
      continue;
    }
    if (PRIMARY_LAW_HOST.test(host)) return true;
  }
  return false;
}

export function countPrimaryLawGuides({ rootDir }) {
  const guidesDir = join(rootDir, "practice-guides");
  const guides = [];
  for (const path of listMarkdown(guidesDir)) {
    const text = readFileSync(path, "utf-8").replace(/\r\n/g, "\n");
    const type = text.match(FRONT_MATTER_TYPE)?.[1]?.trim();
    if (!GUIDE_TYPES.has(type)) continue;
    guides.push({ path: relative(rootDir, path), cites: citesPrimaryLaw(text) });
  }
  guides.sort((a, b) => a.path.localeCompare(b.path));
  if (guides.length === 0) {
    throw new Error(`No practice guides found under ${guidesDir}.`);
  }
  return {
    total: guides.length,
    citing: guides.filter((g) => g.cites).length,
    notCiting: guides.filter((g) => !g.cites).map((g) => g.path),
  };
}
