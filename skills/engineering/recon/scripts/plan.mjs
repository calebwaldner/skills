// Shared by shoot.mjs and publish.mjs: loads <workdir>/shots.mjs and numbers its shots.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function loadPlan(workdir) {
  const { default: plan } = await import(pathToFileURL(path.join(workdir, 'shots.mjs')).href);
  const shots = plan.sections.flatMap(section =>
    section.shots.map(shot => ({ ...shot, section: section.title, design: section.design ?? plan.design })),
  );
  const width = Math.max(2, String(shots.length).length);
  const problems = [];
  const seen = new Set();
  shots.forEach((shot, i) => {
    shot.number = String(i + 1).padStart(width, '0');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(shot.name ?? '')) problems.push(`shot ${shot.number}: name must be kebab-case, got "${shot.name}"`);
    if (seen.has(shot.name)) problems.push(`shot ${shot.number}: duplicate name "${shot.name}"`);
    seen.add(shot.name);
    if (!shot.caption?.trim()) problems.push(`${shot.name}: no caption`);
    if (typeof shot.run !== 'function') problems.push(`${shot.name}: no run function`);
    if (!shot.design) problems.push(`${shot.name}: no design file`);
  });
  if (!shots.length) problems.push('the plan has no shots');
  if (problems.length) throw new Error(`shots.mjs:\n  ${problems.join('\n  ')}`);
  return { plan, shots };
}
