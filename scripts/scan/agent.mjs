// The LLM fallback: when code can't do the job (scanner broke, no scanner, or findings that need
// judgment), hand the prompt to a headless Claude Code agent with a tight brief and tight
// permissions. The 2026 guard runs afterwards and reverts anything without current evidence.
import { spawnSync } from 'node:child_process';

export function agentPrompt(id, report, year) {
  const why = !report.scanner
    ? 'There is no code scanner for this prompt, so you are the only check.'
    : !report.ok
      ? `The code scanner FAILED: ${report.problems.join('; ')}. Do not trust its findings. Research this prompt yourself.`
      : `The code scanner worked and found items that need a human-style judgment (see research/scan/${id}.json: "candidates" are new names in the exact answer shape, "missing" are our answers the official roster no longer lists, "near" are probable spelling variants, "listedButClosed"/"listedButUnsure" are status conflicts).`;
  return `You are the research fallback for the Cornellion trivia game, prompt "${id}".
${why}

Steps:
1. Read research/BRIEF.md (the rules).
2. Run: npm run research -- brief ${id}
3. ${report.scanner ? `Read research/scan/${id}.json and decide every item in it.` : 'Work through the brief.'}
4. Edit research/prompts/${id}.json in place. New answers need a real tier and aliases (never leave the scanner's placeholder note).
   A scanned name that is not a valid answer: add it to research/scan-ignore.json under "${id}" so it is never raised again.
5. Run: npm run research -- check   (fix anything it reports)
6. Append a dated section to research/log/${id}.md.

HARD RULE, ENFORCED BY CODE: every answer you add, every status you change, and every source you change must cite a
source URL with ${year} evidence: a page published in ${year} (article date, /${year}/ in the URL), a Wikipedia
article edited in ${year}, or, only when ADDING an open answer, a live official cornell.edu / cornellbigred.com page
that lists it (not as "under construction"). Changing a status always needs a page published in ${year}. The page
must mention the answer by name. Copyright footers do not count. After you finish, a guard fetches every one of
those sources and AUTOMATICALLY REVERTS any change without ${year} evidence. If you cannot find ${year} evidence,
leave the answer as it is (or set "unsure" only if it was already unsure) and say so in the log.
Never delete answers. Only edit research/prompts/${id}.json, research/log/${id}.md and research/scan-ignore.json.
Do not commit, deploy, or touch the database. Never use em dashes.`;
}

// CORNELLION_AGENT_CMD overrides the command (the prompt arrives on stdin), for tests or another agent.
export function runAgent(id, prompt) {
  const custom = process.env.CORNELLION_AGENT_CMD;
  const [cmd, args] = custom
    ? ['sh', ['-c', custom]]
    : ['claude', [
        '-p',
        '--model', 'sonnet',
        '--permission-mode', 'acceptEdits',
        '--allowedTools',
        'Read', 'WebSearch', 'WebFetch',
        `Edit(research/prompts/${id}.json)`, `Edit(research/log/${id}.md)`, 'Edit(research/scan-ignore.json)',
        'Bash(npm run research:*)',
      ]];
  const res = spawnSync(cmd, args, { input: prompt, encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'], env: { ...process.env, CORNELLION_AGENT_ID: id }, timeout: 30 * 60 * 1000 });
  if (res.error) return { ok: false, why: res.error.code === 'ENOENT' ? `"${cmd}" is not installed or not on PATH` : res.error.message };
  return { ok: res.status === 0, why: res.status === 0 ? 'finished' : `exited with code ${res.status}` };
}
