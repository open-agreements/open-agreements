import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {describe, expect} from 'vitest';
import {itAllure} from './helpers/allure-test.js';
import {reviewDue} from '../scripts/quality_card_review_due.mjs';

const it = itAllure.epic('Platform & Distribution');

const repoRoot = resolve(import.meta.dirname, '..');
const workflow = readFileSync(resolve(repoRoot, '.github/workflows/quality-card-review-due.yml'), 'utf8');
const shell = workflow.split('        run: |\n')[1]
  ?.split('\n')
  .map((line) => line.startsWith('          ') ? line.slice(10) : line)
  .join('\n');

function runWorkflow(mock: string) {
  if (!shell) throw new Error('quality-card workflow run block missing');
  const log = join(mkdtempSync(join(tmpdir(), 'oa-review-due-')), 'gh.log');
  writeFileSync(log, '');
  const result = spawnSync('bash', ['-c', `FAKE_LOG='${log}'\n${mock}\n${shell}`], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {...process.env, GH_TOKEN: 'fixture', GITHUB_STEP_SUMMARY: '/dev/null', GITHUB_REPOSITORY: 'open-agreements/open-agreements'},
  });
  return {...result, log: readFileSync(log, 'utf8')};
}

describe('quality card review due', () => {
  it('uses UTC calendar days across time zones and opens the window on day 30', () => {
    const card = {next_review_due: '2026-10-11'};
    expect(reviewDue(card, new Date('2026-09-11T23:59:59-07:00'))?.days_remaining).toBe(29);
    expect(reviewDue(card, new Date('2026-09-11T00:00:00Z'))?.days_remaining).toBe(30);
    expect(reviewDue(card, new Date('2026-10-12T00:00:00Z'))?.days_remaining).toBe(-1);
  });

  it('does not invent a due date and rejects impossible dates', () => {
    expect(reviewDue({next_review_due: null})).toBeNull();
    expect(() => reviewDue({next_review_due: '2026-02-30'})).toThrow('invalid next_review_due');
  });

  const marker = '<!-- oa-quality-card-review-due:non-compete-contract-explainer -->';

  // A fake gh: every call is logged as CALL:<args> on stdout. Lookups read the
  // shell variables FAKE_TITLE, FAKE_STATE, FAKE_COMMENT_ID, FAKE_COMMENT_BODY,
  // FAKE_FAIL_LOOKUP. Writes print WRITE:<args>.
  function fakeGh(vars: string) {
    return `
      ${vars}
      gh() {
        printf 'CALL:%s\\n' "$*" >> "$FAKE_LOG"
        case "$1 $2" in
          'issue view')
            if [ -n "$FAKE_FAIL_LOOKUP" ]; then printf 'lookup failed\\n' >&2; return 1; fi
            FAKE_TITLE="$FAKE_TITLE" FAKE_STATE="$FAKE_STATE" command node -e 'console.log(JSON.stringify({state:process.env.FAKE_STATE,title:process.env.FAKE_TITLE}))'
            ;;
          'api --paginate')
            if [ -n "$FAKE_FAIL_COMMENTS" ]; then printf 'comment lookup failed\\n' >&2; return 1; fi
            printf '%s\\n' "$FAKE_COMMENT_ID"
            ;;
          'api repos/'*)
            printf '%s\\n' "$FAKE_COMMENT_BODY"
            ;;
          *)
            printf 'WRITE:%s\\n' "$*" >> "$FAKE_LOG"
            ;;
        esac
      }
    `;
  }

  const dueNode = `
    node() {
      if [ "$1" = scripts/quality_card_review_due.mjs ]; then
        printf '%s\\n' '{"skill":"non-compete-contract-explainer","due":"2026-10-11","days_remaining":-59}'
        return 2
      fi
      command node "$@"
    }
  `;
  const missingNode = dueNode.replace('"2026-10-11"', 'null').replace('-59', 'null');
  const openIssue = `FAKE_TITLE='Counsel and owner decisions for non-compete quality card and private skills'; FAKE_STATE=OPEN; FAKE_COMMENT_ID=''; FAKE_COMMENT_BODY=''`;

  function run(nodeMock: string, vars: string) {
    const result = runWorkflow(`${nodeMock}\n${fakeGh(vars)}`);
    const writes = result.log.split('\n').filter((l) => l.startsWith('WRITE:'));
    return {...result, writes};
  }

  function renderedBody() {
    // Run once with no existing comment and capture the created body.
    const r = run(dueNode, openIssue);
    const create = r.log.split('CALL:issue comment 873 --body ')[1];
    return create.split('\nWRITE:')[0];
  }

  it('creates one marked comment on #873 when due and none exists, never touching #874', () => {
    const r = run(dueNode, openIssue);
    expect(r.status).toBe(0);
    expect(r.writes).toHaveLength(2);
    expect(r.writes[0]).toBe('WRITE:issue edit 873 --add-assignee stevenobiajulu');
    expect(r.writes[1]).toContain('WRITE:issue comment 873 --body ' + marker);
    expect(r.log).toContain('next_review_due: 2026-10-11 (59 UTC days overdue)');
    expect(r.log).not.toContain('tracked in #873');
    expect(r.log).not.toContain('874');
    expect(r.log).not.toContain('issue reopen');
    expect(r.log).not.toContain('--title');
  });

  for (const [days, wording] of [
    [12, 'next_review_due: 2026-10-11 (12 UTC days remaining)'],
    [1, 'next_review_due: 2026-10-11 (1 UTC day remaining)'],
    [0, 'next_review_due: 2026-10-11 (due today, UTC)'],
    [-1, 'next_review_due: 2026-10-11 (1 UTC day overdue)'],
    [-59, 'next_review_due: 2026-10-11 (59 UTC days overdue)'],
  ] as const) {
    it(`words a due date ${days} UTC days away as "${wording}"`, () => {
      const r = run(dueNode.replace('-59', String(days)), openIssue);
      expect(r.status).toBe(0);
      expect(r.log).toContain(wording);
      expect(r.log).not.toContain('(-');
    });
  }

  it('routes a missing date into the comment', () => {
    const r = run(missingNode, openIssue);
    expect(r.status).toBe(0);
    expect(r.log).toContain('no next_review_due is recorded');
  });

  it('edits the existing marked comment in place when its text differs', () => {
    const r = run(dueNode, `${openIssue}; FAKE_COMMENT_ID=4242; FAKE_COMMENT_BODY='${marker} stale text'`);
    expect(r.status).toBe(0);
    expect(r.log).toContain('CALL:api --paginate repos/open-agreements/open-agreements/issues/873/comments');
    expect(r.log).toContain('github-actions[bot]');
    const patches = r.writes.filter((w) => w.includes('-X PATCH'));
    expect(patches).toHaveLength(1);
    expect(patches[0]).toContain('repos/open-agreements/open-agreements/issues/comments/4242');
    expect(r.log).not.toContain('issue comment');
  });

  it('does not write the comment when the existing one is identical', () => {
    const body = renderedBody();
    expect(body).toContain(marker);
    expect(body).toContain('Completion requires');
    const r = runWorkflow(`${dueNode}\n${fakeGh(`${openIssue}; FAKE_COMMENT_ID=4242`)}\nFAKE_COMMENT_BODY=$(cat <<'BODY_EOF'\n${body}\nBODY_EOF\n)`);
    expect(r.status).toBe(0);
    expect(r.log).not.toContain('-X PATCH');
    expect(r.log).not.toContain('issue comment');
  });

  it('reopens #873 when it is closed while the review is due', () => {
    const r = run(dueNode, openIssue.replace('FAKE_STATE=OPEN', 'FAKE_STATE=CLOSED'));
    expect(r.status).toBe(0);
    expect(r.writes[0]).toBe('WRITE:issue reopen 873');
  });

  it('fails without writing when the issue lookup fails', () => {
    const r = run(dueNode, `${openIssue}; FAKE_FAIL_LOOKUP=1`);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('lookup failed');
    expect(r.writes).toHaveLength(0);
  });

  it('fails without writing when the comment lookup fails', () => {
    const r = run(dueNode, `${openIssue}; FAKE_FAIL_COMMENTS=1`);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('comment lookup failed');
    expect(r.writes).toHaveLength(0);
  });

  it('fails without writing when #873 is not the quality-card decision issue', () => {
    const r = run(dueNode, openIssue.replace(/FAKE_TITLE='[^']*'/, "FAKE_TITLE='Unrelated issue'"));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('is not the non-compete quality card decision issue');
    expect(r.writes).toHaveLength(0);
  });

  it('writes nothing when the review is not due', () => {
    const r = run(`
      node() {
        if [ "$1" = scripts/quality_card_review_due.mjs ]; then
          printf '%s\\n' '{"skill":"non-compete-contract-explainer","due":"2027-10-11","days_remaining":300}'
          return 0
        fi
        command node "$@"
      }
    `, openIssue);
    expect(r.status).toBe(0);
    expect(r.log).toBe('');
  });
});
