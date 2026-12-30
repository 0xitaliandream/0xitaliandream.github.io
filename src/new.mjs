// Create a new post:
//   npm run new -- "Titolo del post" --lang it
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const POSTS_DIR = join(ROOT, 'content', 'posts');

const args = process.argv.slice(2);
let lang = 'it';
const words = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lang' || args[i] === '-l') {
    lang = args[++i];
  } else if (args[i].startsWith('--lang=')) {
    lang = args[i].slice('--lang='.length);
  } else {
    words.push(args[i]);
  }
}

const title = words.join(' ').trim();
if (!title) {
  console.error('Uso: npm run new -- "Titolo del post" --lang it');
  process.exit(1);
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'post';
}

const date = today();
const slug = slugify(title);
const file = join(POSTS_DIR, `${date}-${slug}.md`);

if (existsSync(file)) {
  console.error(`Esiste già: ${file}`);
  process.exit(1);
}

mkdirSync(POSTS_DIR, { recursive: true });
writeFileSync(
  file,
  `---
title: "${title.replace(/"/g, '\\"')}"
date: ${date}
lang: ${lang}
summary: ""
---

`
);

console.log(`✓ creato content/posts/${date}-${slug}.md`);
console.log(`  ora aprilo e scrivi. La lingua del post è "${lang}".`);
