import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'posts');
const INDEX_JSON_PATH = path.join(POSTS_DIR, 'index.json');
const POSTS_DATA_JS_PATH = path.join(POSTS_DIR, 'posts-data.js');
const EXPERIENCES_DIR = path.join(ROOT_DIR, 'experiences');
const EXPERIENCES_JSON_PATH = path.join(EXPERIENCES_DIR, 'index.json');
const EXPERIENCES_DATA_JS_PATH = path.join(EXPERIENCES_DIR, 'experiences-data.js');
const FEED_XML_PATH = path.join(ROOT_DIR, 'feed.xml');

const SITE_URL = 'https://pranapositivity.com';
const SITE_TITLE = 'Prana Positivity';
const SITE_DESCRIPTION = 'Daily motivational reflections, affirmations, and guided meditation practices.';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseTags(raw) {
  if (!raw) return [];
  const cleaned = raw.trim();
  if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
    return cleaned
      .slice(1, -1)
      .split(',')
      .map((tag) => stripQuotes(tag))
      .filter(Boolean);
  }
  return cleaned
    .split(',')
    .map((tag) => stripQuotes(tag))
    .filter(Boolean);
}

function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: normalized.trim() };
  }

  const data = {};
  const lines = match[1].split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawValue = line.slice(colonIdx + 1).trim();
    if (key === 'tags') {
      data[key] = parseTags(rawValue);
    } else {
      data[key] = stripQuotes(rawValue);
    }
  }

  return { data, body: match[2].trim() };
}

function isSafeUrl(url) {
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/') || trimmed.startsWith('#');
}

function formatInline(text) {
  let out = escapeHtml(text);

  // Links: [label](url) — only allow safe http/https, relative /, or # links
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const unescapedUrl = url
      .replaceAll('&amp;', '&')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'");
    if (!isSafeUrl(unescapedUrl)) return label;
    const isExternal = /^https?:\/\//i.test(unescapedUrl);
    const attrs = isExternal
      ? `href="${escapeHtml(unescapedUrl)}" target="_blank" rel="noopener noreferrer"`
      : `href="${escapeHtml(unescapedUrl)}"`;
    return `<a ${attrs}>${label}</a>`;
  });

  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold (**text** or __text__)
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic (*text* or _text_)
  out = out.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
  out = out.replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<em>$1</em>');

  return out;
}

function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push('<hr>');
      i += 1;
      continue;
    }

    // Headings (## and ### — promote # to ## to preserve single H1 per page)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(Math.max(headingMatch[1].length, 2), 4);
      blocks.push(`<h${level}>${formatInline(headingMatch[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const quoteParagraphs = quoteLines
        .join('\n')
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${formatInline(p.replace(/\n/g, ' '))}</p>`)
        .join('');
      blocks.push(`<blockquote>${quoteParagraphs}</blockquote>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Unordered list
    if (/^[-+*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-+*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInline(lines[i].trim().replace(/^[-+*]\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s?|[-+*]\s+|\d+\.\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${formatInline(paraLines.join(' '))}</p>`);
  }

  return blocks.join('\n');
}

function stripMarkdown(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function createExcerpt(markdown, maxLen = 170) {
  const paragraphs = markdown
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('#') && !p.startsWith('>') && !/^(\d+\.|[-+*])\s+/.test(p) && !/^-{3,}$/.test(p));

  const first = paragraphs.length > 0 ? stripMarkdown(paragraphs[0]) : stripMarkdown(markdown);
  if (first.length <= maxLen) return first;
  const truncated = first.slice(0, maxLen);
  const lastSpace = truncated.lastIndexOf(' ');
  return `${(lastSpace > 80 ? truncated.slice(0, lastSpace) : truncated).trim()}…`;
}

function sanitizeYoutubeId(raw) {
  if (!raw) return '';
  const cleaned = raw.trim();
  // Accept bare 11-char ID or standard YouTube URL
  if (/^[A-Za-z0-9_-]{11}$/.test(cleaned)) return cleaned;
  const urlMatch = cleaned.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return urlMatch ? urlMatch[1] : '';
}

function toRssDate(isoDate) {
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date().toUTCString();
  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0)).toUTCString();
}

function buildRssXml(posts, experiences, generatedAt) {
  const combined = [
    ...posts.map((post) => ({
      date: post.date,
      slug: post.slug,
      title: post.title,
      link: `${SITE_URL}/?post=${encodeURIComponent(post.slug)}`,
      category: post.category,
      description: post.affirmation
        ? `“${post.affirmation}” — ${post.excerpt}`
        : post.excerpt,
    })),
    ...experiences.map((exp) => ({
      date: exp.date,
      slug: exp.slug,
      title: exp.title,
      link: `${SITE_URL}/${exp.href}`,
      category: `Experience · ${exp.category}`,
      description: exp.summary,
    })),
  ].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.slug.localeCompare(a.slug);
  });

  const latestBuild = combined.length > 0 ? toRssDate(combined[0].date) : new Date(generatedAt).toUTCString();
  const items = combined
    .map((entry) =>
      [
        '    <item>',
        `      <title>${escapeXml(entry.title)}</title>`,
        `      <link>${escapeXml(entry.link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(entry.link)}</guid>`,
        `      <pubDate>${escapeXml(toRssDate(entry.date))}</pubDate>`,
        `      <category>${escapeXml(entry.category)}</category>`,
        `      <description>${escapeXml(entry.description)}</description>`,
        '    </item>',
      ].join('\n')
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(SITE_TITLE)}</title>`,
    `    <link>${escapeXml(`${SITE_URL}/`)}</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    '    <language>en-us</language>',
    `    <lastBuildDate>${escapeXml(latestBuild)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${SITE_URL}/feed.xml`)}" rel="self" type="application/rss+xml"/>`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

async function loadExperiences() {
  let entries;
  try {
    entries = await readdir(EXPERIENCES_DIR, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return { exists: false, experiences: [] };
    throw err;
  }

  const htmlFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort();

  const experiences = [];
  for (const filename of htmlFiles) {
    const filePath = path.join(EXPERIENCES_DIR, filename);
    const raw = await readFile(filePath, 'utf8');
    const match = raw.match(
      /<script\s+type=["']application\/json["']\s+id=["']experience-meta["']\s*>([\s\S]*?)<\/script>/i
    );
    if (!match) {
      throw new Error(
        `Experience "experiences/${filename}" is missing <script type="application/json" id="experience-meta">.`
      );
    }

    let meta;
    try {
      meta = JSON.parse(match[1]);
    } catch (err) {
      throw new Error(`Experience "experiences/${filename}" has invalid #experience-meta JSON: ${err.message}`);
    }

    const title = typeof meta.title === 'string' ? meta.title.trim() : '';
    const date = typeof meta.date === 'string' ? meta.date.trim() : '';
    const summary = typeof meta.summary === 'string' ? meta.summary.trim() : '';

    if (!title) {
      throw new Error(`Experience "experiences/${filename}" is missing a non-empty "title" in #experience-meta.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(
        `Experience "experiences/${filename}" is missing a valid YYYY-MM-DD "date" in #experience-meta.`
      );
    }
    if (!summary) {
      throw new Error(`Experience "experiences/${filename}" is missing a non-empty "summary" in #experience-meta.`);
    }

    const slug = filename.replace(/\.html$/i, '');
    experiences.push({
      slug,
      title,
      date,
      category: typeof meta.category === 'string' && meta.category.trim() ? meta.category.trim() : 'Experience',
      duration: typeof meta.duration === 'string' && meta.duration.trim() ? meta.duration.trim() : 'Open-ended',
      summary,
      tags: Array.isArray(meta.tags) ? meta.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
      accent: meta.accent === 'gold' ? 'gold' : 'sage',
      href: `experiences/${filename}`,
      sourcePath: `experiences/${filename}`,
    });
  }

  experiences.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.slug.localeCompare(a.slug);
  });

  return { exists: true, experiences };
}

async function main() {
  const entries = await readdir(POSTS_DIR, { withFileTypes: true });
  const mdFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort();

  const posts = [];
  for (const filename of mdFiles) {
    const filePath = path.join(POSTS_DIR, filename);
    const raw = await readFile(filePath, 'utf8');
    const { data, body } = parseFrontmatter(raw);
    const slug = filename.replace(/\.md$/i, '');
    const dateFromFilename = slug.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(data.date ?? '') ? data.date : dateFromFilename;

    if (!date) {
      throw new Error(`Post "${filename}" is missing a valid YYYY-MM-DD date in frontmatter or filename.`);
    }

    const title = data.title || slug.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' ');
    const category = data.category || 'Reflection';
    const duration = data.duration || '5 min';
    const affirmation = data.affirmation || '';
    const prompt = data.prompt || '';
    const tags = Array.isArray(data.tags) ? data.tags : [];
    const youtubeId = sanitizeYoutubeId(data.youtubeId);
    const excerpt = data.excerpt || createExcerpt(body);
    const html = markdownToHtml(body);

    posts.push({
      slug,
      title,
      date,
      category,
      duration,
      affirmation,
      prompt,
      tags,
      youtubeId,
      excerpt,
      html,
      sourcePath: `posts/${filename}`,
    });
  }

  // Sort newest-first by calendar date (YYYY-MM-DD), then slug descending
  posts.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.slug.localeCompare(a.slug);
  });

  const { exists: experiencesDirExists, experiences } = await loadExperiences();

  const generatedAt = new Date().toISOString();
  const payload = {
    generatedAt,
    count: posts.length,
    posts,
  };

  const jsonOutput = `${JSON.stringify(payload, null, 2)}\n`;
  const jsOutput = `// Auto-generated by scripts/build-index.mjs — do not edit manually.\nwindow.__PRANA_POSTS__ = ${JSON.stringify(payload, null, 2)};\n`;
  const rssOutput = buildRssXml(posts, experiences, generatedAt);

  const writes = [
    writeFile(INDEX_JSON_PATH, jsonOutput, 'utf8'),
    writeFile(POSTS_DATA_JS_PATH, jsOutput, 'utf8'),
    writeFile(FEED_XML_PATH, rssOutput, 'utf8'),
  ];

  if (experiencesDirExists) {
    const expPayload = {
      generatedAt,
      count: experiences.length,
      experiences,
    };
    writes.push(
      writeFile(EXPERIENCES_JSON_PATH, `${JSON.stringify(expPayload, null, 2)}\n`, 'utf8'),
      writeFile(
        EXPERIENCES_DATA_JS_PATH,
        `// Auto-generated by scripts/build-index.mjs — do not edit manually.\nwindow.__PRANA_EXPERIENCES__ = ${JSON.stringify(expPayload, null, 2)};\n`,
        'utf8'
      )
    );
  }

  await Promise.all(writes);

  console.log(`Built archive index with ${posts.length} post(s) and ${experiences.length} experience(s):`);
  console.log(`  - posts/index.json`);
  console.log(`  - posts/posts-data.js`);
  if (experiencesDirExists) {
    console.log(`  - experiences/index.json`);
    console.log(`  - experiences/experiences-data.js`);
  }
  console.log(`  - feed.xml`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
