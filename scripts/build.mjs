import { mkdir, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
let html = await readFile('index.html', 'utf8');
for (const file of ['app.css', 'app.js', 'analytics.js']) {
  const content = await readFile(`public/${file}`);
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const [name, extension] = file.split('.');
  const versioned = `${name}.${hash}.${extension}`;
  await writeFile(`dist/${versioned}`, content);
  await rm(`dist/${file}`);
  html = html.replaceAll(`/${file}`, `/${versioned}`);
}
await writeFile('dist/index.html', html);
let commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
if (!commit) { try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { commit = 'local'; } }
await writeFile('dist/build-info.json', JSON.stringify({ project: 'ai-hub', commit, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log('Built static site in dist/');
