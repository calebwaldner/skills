/*
Usage: node publish.mjs <workdir> <issue url> [--dry-run] [--replace]

Appends the shots in <workdir>/shots.mjs, with their captions, to the issue's description.
The section sits between two HTML comments, so a later run can find it and --replace it.
*/
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { loadPlan } from './plan.mjs';

const START = '<!-- recon:start -->';
const END = '<!-- recon:end -->';
// Collapsed, so a long set doesn't bury the ticket. GitHub needs the blank line after <summary>
// to render the markdown inside.
const OPEN = `${START}\n<details>\n\n<summary>Design screenshots</summary>\n\n`;
const CLOSE = `</details>\n\n${END}`;
const PER_COMMAND = 50; // gh's limit on --attach
const BODY_LIMIT = 65536; // GitHub's limit on an issue description

const args = process.argv.slice(2);
const flags = args.filter(arg => arg.startsWith('--'));
const [workdirArg, issue] = args.filter(arg => !arg.startsWith('--'));
if (!workdirArg || !issue || flags.some(flag => !['--dry-run', '--replace'].includes(flag))) {
  throw new Error('Usage: node publish.mjs <workdir> <issue url> [--dry-run] [--replace]');
}
const workdir = fs.realpathSync(workdirArg);
const { shots } = await loadPlan(workdir);

const missing = shots.filter(shot => !fs.existsSync(path.join(workdir, 'out', `${shot.name}.png`)));
if (missing.length) throw new Error(`not taken yet: ${missing.map(shot => shot.name).join(', ')}`);

const upload = path.join(workdir, 'upload');
fs.rmSync(upload, { recursive: true, force: true });
fs.mkdirSync(upload);
for (const shot of shots) {
  shot.label = `${shot.number}-${shot.name}`;
  fs.copyFileSync(path.join(workdir, 'out', `${shot.name}.png`), path.join(upload, `${shot.label}.png`));
}

const gh = (...ghArgs) => execFileSync('gh', ghArgs, { cwd: upload, encoding: 'utf8', maxBuffer: 1 << 26 });
const readBody = () => JSON.parse(gh('issue', 'view', issue, '--json', 'body')).body.replace(/\r\n/g, '\n');
const markdown = (batch, previous) => batch.map((shot, i) => {
  const before = i ? batch[i - 1].section : previous;
  const heading = shot.section === before ? '' : `### ${shot.section}\n\n`;
  return `${heading}**${shot.number}.** ${shot.caption.trim()}\n\n![${shot.label}](./${shot.label}.png)\n\n`;
}).join('');
const withoutSection = body => {
  const start = body.indexOf(START);
  const end = body.indexOf(END);
  if (start < 0) return body;
  if (end < start) throw new Error('the recon section in the ticket has lost its end marker; fix it by hand');
  return body.slice(0, start) + body.slice(end + END.length);
};
const squeeze = text => text.replace(/\s+/g, ' ').trim();

const section = `${OPEN}${markdown(shots)}${CLOSE}\n`;
fs.writeFileSync(path.join(workdir, 'section.md'), section);

const original = readBody();
fs.writeFileSync(path.join(workdir, `body-before-${Date.now()}.md`), original);
if (original.includes(START) && !flags.includes('--replace')) {
  throw new Error('the ticket already has a recon section. Pass --replace to swap it out.');
}
// Uploaded image links are longer than the local ones they replace.
const projected = withoutSection(original).length + section.length + shots.length * 60;
if (projected > BODY_LIMIT) throw new Error(`the description would be about ${projected} characters; GitHub allows ${BODY_LIMIT}`);

if (flags.includes('--dry-run')) {
  console.log(`DRY RUN: ${shots.length} shots, nothing posted. See ${path.join(workdir, 'section.md')}`);
  process.exit();
}

let kept;
for (let i = 0; i < shots.length; i += PER_COMMAND) {
  const batch = shots.slice(i, i + PER_COMMAND);
  // Read again right before each write: someone may be editing the ticket.
  const current = readBody();
  let next;
  if (i === 0) {
    kept = withoutSection(current);
    next = `${kept.trimEnd()}\n\n${OPEN}${markdown(batch)}${CLOSE}\n`.trimStart();
  } else {
    if (!current.includes(CLOSE)) throw new Error('the recon section changed or vanished between uploads; someone is editing the ticket');
    kept = withoutSection(current);
    next = current.replace(CLOSE, () => `${markdown(batch, shots[i - 1].section)}${CLOSE}`);
  }
  const bodyFile = path.join(workdir, 'body-next.md');
  fs.writeFileSync(bodyFile, next);
  gh('issue', 'edit', issue, '--body-file', bodyFile, ...batch.flatMap(shot => ['--attach', `./${shot.label}.png`]));
  console.log(`uploaded ${i + batch.length} of ${shots.length}`);
}

const final = readBody();
const problems = [];
if (squeeze(withoutSection(final)) !== squeeze(kept)) problems.push('the rest of the description changed; compare it with body-before-*.md');
const token = gh('auth', 'token').trim();
const sha = data => createHash('sha256').update(data).digest('hex');
const links = new Map([...final.matchAll(/!\[([^\]]*)\]\((https:\/\/github\.com\/[^)\s]+)\)/g)].map(match => [match[1], match[2]]));
const queue = [...shots];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let shot = queue.shift(); shot; shot = queue.shift()) {
    const link = links.get(shot.label);
    if (!link) {
      problems.push(`${shot.label}: no image in the ticket`);
      continue;
    }
    const response = await fetch(link, { headers: { authorization: `token ${token}` } });
    const same = response.ok && sha(Buffer.from(await response.arrayBuffer())) === sha(fs.readFileSync(path.join(upload, `${shot.label}.png`)));
    if (!same) problems.push(`${shot.label}: the uploaded image does not match (HTTP ${response.status})`);
  }
}));
if (problems.length) {
  console.log(`NOT VERIFIED:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log(`VERIFIED: ${shots.length} screenshots in ${issue}`);
}
