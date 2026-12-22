import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'posts');
const EXPERIENCES_DIR = path.join(ROOT_DIR, 'experiences');
const TIMEZONE = 'America/New_York';

const EXPERIENCE_IDEAS = [
  {
    slug: 'zen-ripple-pond',
    title: 'Zen Ripple Pond',
    category: 'Game',
    summary: 'Tap or press keys across a still garden pond to release soft concentric ripples, floating lotus petals, and gentle water harmonics.',
  },
  {
    slug: 'singing-bowl-sequencer',
    title: 'Singing Bowl Chime Sequencer',
    category: 'Sound',
    summary: 'Arrange warm Tibetan-inspired bowl tones along an unhurried circular loop to create meditative chime rhythms.',
  },
  {
    slug: 'rain-and-hearth-mixer',
    title: 'Gentle Rain & Hearth Mixer',
    category: 'Sound',
    summary: 'Layer synthesized rain, soft wind through pines, and distant fireplace crackle to build a calm ambient backdrop.',
  },
  {
    slug: 'firefly-breath-meadow',
    title: 'Firefly Breath Meadow',
    category: 'Game',
    summary: 'Guide drifting twilight fireflies across a meadow in harmony with slow inhales and exhales.',
  },
  {
    slug: 'mindful-color-mandala',
    title: 'Mindful Color Mandala',
    category: 'Visual',
    summary: 'Tap petals in a symmetrical sacred-geometry mandala with earthy sage and gold palettes for a quiet creative pause.',
  },
  {
    slug: 'gratitude-sky-lanterns',
    title: 'Gratitude Sky Lanterns',
    category: 'Game',
    summary: 'Write brief notes of gratitude and release glowing paper lanterns into a peaceful dusk sky (stored only in your browser).',
  },
  {
    slug: 'pebble-balance-garden',
    title: 'Pebble Balance Garden',
    category: 'Game',
    summary: 'Slowly stack smooth river stones into a tranquil cairn, practicing steadiness, patience, and gentle focus.',
  },
  {
    slug: 'starlight-constellation-weaver',
    title: 'Starlight Constellation Weaver',
    category: 'Visual',
    summary: 'Connect calm night-sky stars with delicate glowing lines and soft celesta notes to draw personal constellations.',
  },
  {
    slug: 'driftwood-wind-chimes',
    title: 'Driftwood Wind Chimes',
    category: 'Sound',
    summary: 'Adjust breeze strength and pentatonic tuning as virtual bamboo and brass chimes sway organically.',
  },
  {
    slug: 'cloud-watching-canvas',
    title: 'Cloud Watching Canvas',
    category: 'Visual',
    summary: 'Rest your gaze on slowly drifting, procedurally painted horizon clouds with shifting dawn-to-dusk light.',
  },
  {
    slug: 'origami-fold-pacer',
    title: 'Origami Fold Pacer',
    category: 'Visual',
    summary: 'Follow a soothing animated geometric folding sequence paired with quiet breath cues and crisp paper sound design.',
  },
  {
    slug: 'tea-steam-timer',
    title: 'Tea Steam Timer',
    category: 'Sound',
    summary: 'A quiet steeping companion featuring rising steam wisps, herbal steep presets, and a soft ceramic completion bell.',
  },
];

function getTodayInZone(timeZone) {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const lookup = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
  const today = `${lookup.year}-${lookup.month}-${lookup.day}`;

  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
  }).format(now);

  return { today, weekday };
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
  const inner = cleaned.startsWith('[') && cleaned.endsWith(']') ? cleaned.slice(1, -1) : cleaned;
  return inner
    .split(',')
    .map((tag) => stripQuotes(tag))
    .filter(Boolean);
}

function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return {};

  const data = {};
  for (const line of match[1].split('\n')) {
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
  return data;
}

function extractExperienceMeta(html, filename) {
  const match = html.match(
    /<script\s+type=["']application\/json["']\s+id=["']experience-meta["']\s*>([\s\S]*?)<\/script>/i
  );
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch (err) {
    throw new Error(`Invalid JSON in #experience-meta of "experiences/${filename}": ${err.message}`);
  }
}

async function loadPosts() {
  let entries;
  try {
    entries = await readdir(POSTS_DIR, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }

  const mdFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort();

  const posts = [];
  for (const filename of mdFiles) {
    const raw = await readFile(path.join(POSTS_DIR, filename), 'utf8');
    const data = parseFrontmatter(raw);
    const slug = filename.replace(/\.md$/i, '');
    const dateFromFilename = slug.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(data.date ?? '') ? data.date : dateFromFilename;
    if (!date) continue;

    posts.push({
      date,
      slug,
      title: data.title || slug.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' '),
      category: data.category || 'Reflection',
      affirmation: data.affirmation || '',
      tags: Array.isArray(data.tags) ? data.tags : [],
    });
  }

  posts.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.slug.localeCompare(a.slug);
  });

  return posts;
}

async function loadExperiences() {
  let entries;
  try {
    entries = await readdir(EXPERIENCES_DIR, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }

  const htmlFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort();

  const experiences = [];
  for (const filename of htmlFiles) {
    const raw = await readFile(path.join(EXPERIENCES_DIR, filename), 'utf8');
    const meta = extractExperienceMeta(raw, filename);
    if (!meta) continue;
    const slug = filename.replace(/\.html$/i, '');
    experiences.push({
      date: meta.date || '',
      slug,
      title: meta.title || slug.replace(/-/g, ' '),
      category: meta.category || 'Experience',
      summary: meta.summary || '',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
    });
  }

  experiences.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.slug.localeCompare(a.slug);
  });

  return experiences;
}

async function main() {
  const { today, weekday } = getTodayInZone(TIMEZONE);
  const [posts, experiences] = await Promise.all([loadPosts(), loadExperiences()]);

  const todayExistingPosts = posts.filter((p) => p.date === today);
  const todayExistingExperiences = experiences.filter((e) => e.date === today);

  const hasTodayDailyPost = todayExistingPosts.some(
    (p) => String(p.category).toLowerCase() !== 'story'
  );
  const hasTodayStory = todayExistingPosts.some(
    (p) => String(p.category).toLowerCase() === 'story'
  );
  const hasTodayExperience = todayExistingExperiences.length > 0;

  const existingSlugs = new Set(experiences.map((e) => e.slug.toLowerCase()));
  const existingTitles = new Set(experiences.map((e) => e.title.toLowerCase()));

  const unusedExperienceIdeas = EXPERIENCE_IDEAS.filter(
    (idea) =>
      !existingSlugs.has(idea.slug.toLowerCase()) &&
      !existingTitles.has(idea.title.toLowerCase())
  );

  const plan = {
    timezone: TIMEZONE,
    today,
    weekday,
    tasks: {
      dailyPostRequired: !hasTodayDailyPost,
      wednesdayStoryRequired: weekday === 'Wednesday' && !hasTodayStory,
      sundayExperienceRequired: weekday === 'Sunday' && !hasTodayExperience,
    },
    todayExistingPosts,
    todayExistingExperiences,
    recentPosts: posts.slice(0, 14),
    existingExperiences: experiences.map(({ date, slug, title, category, summary }) => ({
      date,
      slug,
      title,
      category,
      summary,
    })),
    unusedExperienceIdeas,
  };

  console.log(JSON.stringify(plan, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
