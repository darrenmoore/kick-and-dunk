#!/usr/bin/env node
// When Claude stops: once a session, after its first commit that is not `chore` or `docs`, asks for steps 1 and 2 of /improve. One reminder if no answer
// comes, never more, or the turn would never end. Comes from inselnova. "Nothing worth writing down" is the usual answer: no failure, no rule.
// Several sessions share this folder, so a commit only counts if its subject is in a `git commit` command of this session.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const parse = (text) => { try { return JSON.parse(text); } catch { return undefined; } };
const input = parse(readFileSync(0, 'utf8')) ?? {};
const { session_id: session = 'none', transcript_path: transcript, cwd = process.cwd() } = input;

const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const ask = (reason) => console.log(JSON.stringify({ decision: 'block', reason }));

const folder = join(tmpdir(), 'kick-and-dunk-improve');
mkdirSync(folder, { recursive: true });
const memory = join(folder, `${session.replace(/[^\w-]/g, '')}.json`);
const entries = transcript && existsSync(transcript) ? readFileSync(transcript, 'utf8').split('\n').map(parse).filter(Boolean) : [];
const blocks = (entry) => (Array.isArray(entry.message?.content) ? entry.message.content : []);

if (existsSync(memory)) {
  const { askedAt, isReminded } = parse(readFileSync(memory, 'utf8')) ?? {};
  const isAnswered = entries.some((entry) => entry.type === 'assistant' && entry.timestamp >= askedAt
    && blocks(entry).some(({ type, text }) => type === 'text' && /improve triage/i.test(text)));
  if (askedAt && !isReminded && !isAnswered) {
    writeFileSync(memory, JSON.stringify({ askedAt, isReminded: true }));
    ask('The /improve triage has no answer yet. Reply with an "Improve triage:" line (nothing worth writing down, or the gap), then stop. This is the last reminder.');
  }
  process.exit(0);
}

const uses = entries.flatMap(blocks).filter(({ type }) => type === 'tool_use');
const isDone = uses.some(({ name, input: given }) => name === 'Skill' && given?.skill === 'improve')
  || entries.some(({ message }) => JSON.stringify(message?.content ?? '').includes('<command-name>/improve</command-name>'));
const commits = uses.map(({ input: given }) => given?.command).filter((command) => typeof command === 'string' && /(^|[;&|(]\s*|\n\s*)git commit\b/.test(command));
const since = entries.find(({ timestamp }) => timestamp)?.timestamp;
if (isDone || !commits.length || !since) process.exit(0);

const isOurs = git('log', `--since=${since}`, '--format=%s', 'HEAD').split('\n')
  .some((subject) => /^(feat|fix|test|refactor|perf)\b.*:/.test(subject) && commits.some((command) => command.includes(subject)));
if (!isOurs) process.exit(0);

writeFileSync(memory, JSON.stringify({ askedAt: new Date().toISOString() }));
ask(`This session committed work. Before stopping, do steps 1 and 2 of the improve skill (.agents/skills/improve/SKILL.md) as a triage:
list what went wrong or took too long in THIS session, also what you caught yourself, and sort each into already-a-rule / real gap / just once.
Look each up in .git/agent-slips.log first (twice in there is a real gap), then add a line for each.

- No real gap: say "Improve triage: nothing worth writing down" and why in one line, and stop.
- A real gap: finish the skill, and say "Improve triage:" with what you wrote and what you removed. Do not commit it unless the owner asked.
  Leave a file alone that another session is editing.

This comes once a session.`);
