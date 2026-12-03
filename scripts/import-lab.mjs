#!/usr/bin/env node
/**
 * Import the test register of the technical R&D lab (Energy-Never-Dies-Technical-RD).
 *
 *   npm run import:lab -- "/path/to/Energy-Never-Dies-Technical-RD"
 *
 * Reads every `meta.json`, writes src/content/lab/tests.json and copies the
 * preview images from 01-Dashboard/previews to public/lab/ (resized WebP).
 * English names come from scripts/lab-names.en.json. The original Dutch notes
 * are kept in the data (`nameNl`, `question`, `tested`).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const labDir = process.argv[2];
if (!labDir || !fs.existsSync(labDir)) {
  console.error('Usage: npm run import:lab -- "/path/to/Energy-Never-Dies-Technical-RD"');
  process.exit(1);
}
const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lab-names.en.json'), 'utf8'));
const tests = [];
const warnings = [];
const previewOut = path.join(ROOT, 'public/lab');
fs.mkdirSync(previewOut, { recursive: true });

for (const cat of fs.readdirSync(labDir).sort()) {
  const catDir = path.join(labDir, cat);
  if (!fs.statSync(catDir).isDirectory()) continue;
  for (const t of fs.readdirSync(catDir).sort()) {
    const metaFile = path.join(catDir, t, 'meta.json');
    if (!fs.existsSync(metaFile)) continue;
    const m = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    const name = en.names[m.id];
    if (!name) warnings.push(`${m.id}: no English name in scripts/lab-names.en.json (Dutch name used).`);
    const preview = path.join(labDir, '01-Dashboard/previews', `${m.id}.png`);
    let previewPath;
    if (fs.existsSync(preview)) {
      // Small WebP version (the originals are large screenshots).
      await sharp(preview).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(previewOut, `${m.id}.webp`));
      previewPath = `lab/${m.id}.webp`;
    }
    tests.push({
      id: m.id,
      name: name ?? m.name,
      nameNl: m.name,
      category: en.categories[cat] ?? cat,
      priority: m.priority,
      evidence: m.evidence,
      status: en.status[m.impl] ?? m.impl,
      needsPhysical: Boolean(m.needsPhysical),
      duration: m.duration,
      question: m.question,
      tested: m.tested,
      preview: previewPath,
    });
  }
}
const out = path.join(ROOT, 'src/content/lab/tests.json');
fs.writeFileSync(out, JSON.stringify(tests, null, 2) + '\n');
console.log(`${tests.length} lab tests written to ${path.relative(ROOT, out)}`);
warnings.forEach((w) => console.warn('! ' + w));
