// Static site generator: content/posts/*.md -> dist/
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  readdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderMarkdown, escapeHtml } from './markdown.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = join(ROOT, 'dist');
const POSTS_DIR = join(ROOT, 'content', 'posts');
const PUBLIC_DIR = join(ROOT, 'public');

const LANG_NAMES = { it: 'Italiano', en: 'English' };
const langName = (code) => LANG_NAMES[code] || code.toUpperCase();
const langShort = (code) => code.toUpperCase();

export function loadConfig() {
  return JSON.parse(readFileSync(join(ROOT, 'site.config.json'), 'utf8'));
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: raw };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!mm) continue;
    let val = mm[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    } else if (val === 'true') {
      val = true;
    } else if (val === 'false') {
      val = false;
    }
    data[mm[1]] = val;
  }
  return { data, body: raw.slice(m[0].length) };
}

export function loadPosts({ drafts = false } = {}) {
  const cfg = loadConfig();
  const posts = [];
  if (!existsSync(POSTS_DIR)) return posts;

  for (const file of readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md')).sort()) {
    const raw = readFileSync(join(POSTS_DIR, file), 'utf8');
    const { data, body } = parseFrontmatter(raw);
    if (data.draft === true && !drafts) continue;

    const base = file.replace(/\.md$/, '');
    const slug = base.replace(/^\d{4}-\d{2}-\d{2}-/, '');
    let date = data.date;
    if (!date) {
      const m = base.match(/^(\d{4}-\d{2}-\d{2})/);
      if (m) date = m[1];
    }
    if (!data.title || !date) {
      throw new Error(`Frontmatter incompleto in ${file}: servono "title" e "date".`);
    }

    posts.push({
      slug,
      title: String(data.title),
      date: String(date),
      lang: String(data.lang || cfg.lang || 'it'),
      summary: data.summary ? String(data.summary) : '',
      body,
      file,
    });
  }

  const seen = new Set();
  for (const p of posts) {
    if (seen.has(p.slug)) throw new Error(`Slug duplicato: "${p.slug}" (${p.file})`);
    seen.add(p.slug);
  }

  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
  return posts;
}

// ---------- templates ----------

function navLinks(cfg, root) {
  const links = cfg.links || {};
  const items = [];
  if (links.github) items.push(`<a href="${escapeHtml(links.github)}" rel="me">GitHub</a>`);
  if (links.x) items.push(`<a href="${escapeHtml(links.x)}" rel="me">X</a>`);
  items.push(`<a href="${root}feed.xml">RSS</a>`);
  return items;
}

function layout({ cfg, lang, title, description, root, main }) {
  const nav = navLinks(cfg, root);
  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${root}styles.css">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(cfg.name)}" href="${root}feed.xml">
</head>
<body>
  <div class="wrap">
    <header class="site-header">
      <a class="brand" href="${root}">${escapeHtml(cfg.name)}</a>
      <nav class="site-nav" aria-label="Link">${nav.join('')}</nav>
    </header>
    <main>
${main}
    </main>
    <footer class="site-footer">
      <span>© ${new Date().getFullYear()} ${escapeHtml(cfg.name)}</span>
      <span class="footer-links">${nav.join('')}</span>
    </footer>
  </div>
</body>
</html>
`;
}

function filterBar({ root, current, langs }) {
  const active = (k) => (k === current ? ' aria-current="page"' : '');
  const items = [];
  const allHref = current === 'all' ? './' : root;
  items.push(`<a href="${allHref}"${active('all')}>Tutti</a>`);
  for (const lang of langs) {
    const href = current === 'all' ? `${lang}/` : current === lang ? './' : `../${lang}/`;
    items.push(`<a href="${href}"${active(lang)}>${langName(lang)}</a>`);
  }
  return items.join('\n      ');
}

function renderIndex({ cfg, allPosts, langs, current }) {
  const root = current === 'all' ? './' : '../';
  const posts = current === 'all' ? allPosts : allPosts.filter((p) => p.lang === current);
  const htmlLang = current === 'all' ? cfg.lang || 'it' : current;
  const title = current === 'all' ? cfg.name : `${langName(current)} — ${cfg.name}`;

  const list = posts.length
    ? `      <ul class="post-list">
${posts
  .map(
    (p) => `        <li>
          <time datetime="${escapeHtml(p.date)}">${escapeHtml(p.date)}</time>
          <a href="${root}posts/${p.slug}/">${escapeHtml(p.title)}</a>
          <span class="chip" title="${escapeHtml(langName(p.lang))}">${escapeHtml(langShort(p.lang))}</span>
        </li>`
  )
  .join('\n')}
      </ul>`
    : `      <p class="empty">${
        current === 'all'
          ? 'Ancora niente qui. Torna presto.'
          : current === 'en'
            ? 'No posts in English yet.'
            : 'Ancora nessun post in questa lingua.'
      }</p>`;

  const main = `      <section class="index">
      <p class="tagline">${escapeHtml(cfg.tagline || '')}</p>
      <nav class="filters" aria-label="Lingua">
      ${filterBar({ root, current, langs })}
      </nav>
${list}
      </section>`;

  return layout({ cfg, lang: htmlLang, title, description: cfg.tagline || cfg.name, root, main });
}

function renderPost({ cfg, post, newer, older }) {
  const root = '../../';
  const body = renderMarkdown(post.body);
  const labels =
    post.lang === 'en'
      ? { older: '← older', newer: 'newer →' }
      : { older: '← più vecchio', newer: 'più recente →' };

  const navItems = [];
  if (older) {
    navItems.push(
      `<a class="prev" href="../../posts/${older.slug}/"><span>${labels.older}</span><strong>${escapeHtml(older.title)}</strong></a>`
    );
  }
  if (newer) {
    navItems.push(
      `<a class="next" href="../../posts/${newer.slug}/"><span>${labels.newer}</span><strong>${escapeHtml(newer.title)}</strong></a>`
    );
  }
  const postNav = navItems.length
    ? `      <nav class="post-nav" aria-label="Altri post">
${navItems.map((n) => `        ${n}`).join('\n')}
      </nav>`
    : '';

  const main = `      <article class="post">
        <header class="post-header">
          <a class="back" href="${root}">← tutti i post</a>
          <h1>${escapeHtml(post.title)}</h1>
          <p class="post-meta">
            <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
            <span class="chip" title="${escapeHtml(langName(post.lang))}">${escapeHtml(langShort(post.lang))}</span>
          </p>
        </header>
        <div class="post-body">
${body}
        </div>
      </article>
${postNav}`;

  return layout({
    cfg,
    lang: post.lang,
    title: `${post.title} — ${cfg.name}`,
    description: post.summary || cfg.tagline || cfg.name,
    root,
    main,
  });
}

function renderFeed(cfg, posts) {
  const base = (cfg.url || 'https://example.com').replace(/\/+$/, '');
  const items = posts
    .map((p) => {
      const url = `${base}/posts/${p.slug}/`;
      const html = renderMarkdown(p.body);
      return `    <item>
      <title>${escapeHtml(p.title)}</title>
      <link>${escapeHtml(url)}</link>
      <guid isPermaLink="true">${escapeHtml(url)}</guid>
      <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeHtml(html)}</description>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(cfg.name)}</title>
    <link>${escapeHtml(base)}/</link>
    <description>${escapeHtml(cfg.tagline || cfg.name)}</description>
    <atom:link href="${escapeHtml(base)}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

// ---------- build ----------

export function build({ drafts = false, quiet = false } = {}) {
  const cfg = loadConfig();
  const allPosts = loadPosts({ drafts });

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  const write = (rel, content) => {
    const file = join(DIST, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };

  // Languages: always it + en, plus any other language used in posts.
  const langs = [...new Set(['it', 'en', ...allPosts.map((p) => p.lang)])];

  write('index.html', renderIndex({ cfg, allPosts, langs, current: 'all' }));
  for (const lang of langs) {
    write(join(lang, 'index.html'), renderIndex({ cfg, allPosts, langs, current: lang }));
  }

  for (const post of allPosts) {
    const sameLang = allPosts.filter((p) => p.lang === post.lang);
    const idx = sameLang.findIndex((p) => p.slug === post.slug);
    // sorted newest -> oldest: index-1 is newer, index+1 is older
    const newer = sameLang[idx - 1] || null;
    const older = sameLang[idx + 1] || null;
    write(join('posts', post.slug, 'index.html'), renderPost({ cfg, post, newer, older }));
  }

  write('feed.xml', renderFeed(cfg, allPosts));

  if (existsSync(PUBLIC_DIR)) {
    for (const entry of readdirSync(PUBLIC_DIR, { withFileTypes: true })) {
      if (entry.isFile()) copyFileSync(join(PUBLIC_DIR, entry.name), join(DIST, entry.name));
    }
  }

  if (!quiet) {
    console.log(`✓ build: ${allPosts.length} post → dist/`);
  }
  return { posts: allPosts, langs };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    build({ drafts: process.argv.includes('--drafts') });
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}
