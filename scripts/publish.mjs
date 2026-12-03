#!/usr/bin/env node
/**
 * npm run publish
 *
 * 1. Checks the content and builds the site (nothing is published if this fails).
 * 2. Shows what changed.
 * 3. Asks for a commit message and an explicit "yes".
 * 4. Commits and pushes to GitHub. GitHub Actions then deploys the site.
 *
 * Nothing is committed or pushed without your confirmation.
 */
import { execSync, spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const read = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

try {
  read('git rev-parse --is-inside-work-tree');
} catch {
  console.error('This folder is not a git repository yet. See README > Publishing.');
  process.exit(1);
}

const changes = read('git status --porcelain');
if (!changes) {
  console.log('Nothing to publish: no changes.');
  process.exit(0);
}

console.log('\n1/3  Checking content and building the site…\n');
const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' });
if (build.status !== 0) {
  console.error('\n✕ The build failed. Fix the errors above; nothing was published.');
  process.exit(1);
}

console.log('\n2/3  These files changed:\n');
run('git status --short');

const rl = readline.createInterface({ input, output });
const message = (await rl.question('\nCommit message (e.g. "Add coach meeting 4 December"): ')).trim();
if (!message) { console.log('No message, cancelled.'); rl.close(); process.exit(0); }
const branch = read('git rev-parse --abbrev-ref HEAD');
const ok = (await rl.question(`Publish these changes to "${branch}" on GitHub? Type "yes" to continue: `)).trim().toLowerCase();
rl.close();
if (ok !== 'yes') { console.log('Cancelled. Nothing was committed.'); process.exit(0); }

console.log('\n3/3  Committing and pushing…\n');
run('git add -A');
spawnSync('git', ['commit', '-m', message], { stdio: 'inherit' });
run(`git push origin ${branch}`);
console.log('\n✓ Pushed. GitHub Actions is now building and deploying the site (Actions tab on GitHub, about 1–2 minutes).');
