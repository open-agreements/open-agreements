import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import yaml from "js-yaml";

// Counts the practice guides under practice-guides/, for the README.
//
// A guide is a markdown file whose front matter `type` is one of GUIDE_TYPES.
// index.md and log.md files, topic pages ("Law Topic") and the privacy-policy
// phrase library are not counted. The legacy "… Practice Note" names are kept
// for the same reason as in library-data.mjs.
const GUIDE_TYPES = new Set([
  "Practice Guide",
  "State Law Practice Guide",
  "Practice Note",
  "State Law Practice Note",
]);

function listMarkdown(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMarkdown(path));
    else if (entry.name.endsWith(".md")) out.push(path);
  }
  return out;
}

function frontMatterType(raw) {
  const match = raw.replace(/^﻿/, "").replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/);
  if (!match) return undefined;
  try {
    return yaml.load(match[1])?.type;
  } catch {
    return undefined;
  }
}

export function countPracticeGuides({ rootDir }) {
  const guidesDir = join(rootDir, "practice-guides");
  const total = listMarkdown(guidesDir).filter((path) =>
    GUIDE_TYPES.has(frontMatterType(readFileSync(path, "utf-8"))),
  ).length;
  if (total === 0) {
    throw new Error(`No practice guides found under ${guidesDir}.`);
  }
  return total;
}
