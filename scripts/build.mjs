import { mkdir, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await writeFile('dist/index.html', await readFile('index.html'));
let commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
if (!commit) { try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { commit = 'local'; } }
await writeFile('dist/build-info.json', JSON.stringify({ project: 'ai-hub', commit, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log('Built static site in dist/');
