# Prana Positivity (`pranapositivity.com`)

A serene, responsive static website for daily motivational reflections, mindful affirmations, guided breathing, and a searchable archive of past posts — designed to be served directly by **GitHub Pages** with zero external build tools.

## Features

- **Today's Featured Reflection**: Automatically highlights the newest post with a daily affirmation card (copy & share buttons), full reading view, optional reflection prompt, tags, and older/newer navigation.
- **Guided Breathing Sanctuary**: Built-in interactive breathing timer with Box (4-4-4-4), Calm (4-7-8), and Coherent (5-5) cadences, selectable durations, smooth reduced-motion-safe animation, and an optional Web Audio gentle chime.
- **Interactive Experiences (Mindful Lab)**: Dedicated library of self-contained browser soundscapes, meditation instruments, and relaxation games — starting with the **Meditation Tonal Generator** (`experiences/meditation-tonal-generator.html`).
- **Searchable, Filterable Archive**: Live search across titles, affirmations, tags, and full post text, plus category filters, month filtering, pagination, and a distraction-free modal reader with shareable `?post=<slug>` permalinks.
- **Light & Dark Themes**: Automatically follows the visitor's system preference with a persistent two-state manual override.
- **RSS Feed**: Generates `feed.xml` covering both daily reflections and new interactive experiences on every update.
- **Optional Video Visualization Embeds**: Add a `youtubeId` in any post's frontmatter to render a privacy-enhanced click-to-load `youtube-nocookie.com` video player.

## Publish a Daily Post in 30 Seconds

### Option A — Right from GitHub.com (automatic)

1. Open the [`posts/`](posts/) folder in your repository on GitHub.
2. Click **Add file → Create new file**.
3. Name it `YYYY-MM-DD-short-title.md` (for example: `2026-12-19-morning-stillness.md`).
4. Copy the starter format from [`posts/_template.md`](posts/_template.md), fill in the frontmatter and write your reflection in Markdown.
5. Commit directly to `main`.

The included GitHub Action (`.github/workflows/update-index.yml`) automatically runs `node scripts/build-index.mjs` and commits the updated `posts/index.json`, `posts/posts-data.js`, `experiences/index.json`, `experiences/experiences-data.js`, and `feed.xml`. GitHub Pages then publishes the new entry within a minute.

> **Tip:** Make sure GitHub Actions has **Read and write permissions** under *Settings → Actions → General → Workflow permissions*.

### Option B — From your local machine

1. Duplicate `posts/_template.md` as `posts/YYYY-MM-DD-short-title.md` and write your post.
2. Rebuild the archive index and RSS feed:
   ```bash
   node scripts/build-index.mjs
   ```
3. Commit and push to `main`:
   ```bash
   git add .
   git commit -m "post: add daily reflection for YYYY-MM-DD"
   git push
   ```

### Frontmatter Reference

```markdown
---
title: Your Daily Title
date: 2026-12-19
category: Meditation
duration: 5 min
affirmation: Your single-sentence daily affirmation goes here.
prompt: Optional journaling or reflection question for the day.
tags: [stillness, breath, clarity]
youtubeId:
---
```

- `youtubeId` is optional (accepts an 11-character video ID or standard YouTube URL).
- Files beginning with `_` (such as `_template.md`) are automatically ignored by the index builder.
- `excerpt` is optional; if omitted, one is generated automatically from the first paragraph.

## Add an Interactive Experience

1. Duplicate `experiences/_template.html` as `experiences/<kebab-slug>.html`.
2. Fill in the `<script type="application/json" id="experience-meta">` metadata block (`title`, `date`, `category`, `duration`, `summary`, `tags`, `accent`).
3. Keep styles and JavaScript self-contained (linking `../styles/main.css` for shared light/dark theme tokens and `.prana-slider` controls).
4. Run `node scripts/build-index.mjs` to update `experiences/index.json`, `experiences/experiences-data.js`, and `feed.xml`.

## Scheduled Content Cadence

`scripts/today-plan.mjs` inspects the current date in `America/New_York` along with existing posts and experiences so automated daily runs stay idempotent and avoid repeating themes:

- **Every day**: Fresh daily affirmation and reflection post (`posts/YYYY-MM-DD-<slug>.md`).
- **Every Wednesday**: Bonus calming, satisfying short story (`posts/YYYY-MM-DD-story-<slug>.md`, `category: Story`).
- **Every Sunday**: Bonus self-contained interactive experience (`experiences/<slug>.html`).

## Local Preview

- Open `index.html` directly in a browser (works offline thanks to `posts/posts-data.js`), **or**
- Serve it over HTTP for the closest match to GitHub Pages:
  ```bash
  npx serve .
  ```

## Project Structure

```text
.
├── .github/workflows/update-index.yml  # Auto-rebuilds index & RSS on push
├── .nojekyll                           # Disables Jekyll processing on GitHub Pages
├── index.html                          # Main semantic page & native reader dialog
├── logo.png                            # Prana Positivity brand mark
├── feed.xml                            # Generated RSS 2.0 feed
├── experiences/
│   ├── _template.html                  # Starter template for new interactive experiences
│   ├── index.json                      # Generated experiences JSON (used over HTTP)
│   ├── experiences-data.js             # Generated JS mirror (enables file:// preview)
│   └── meditation-tonal-generator.html # Web Audio drone & binaural beat generator
├── posts/
│   ├── _template.md                    # Starter template for new daily posts
│   ├── index.json                      # Generated archive JSON (used over HTTP)
│   ├── posts-data.js                   # Generated JS mirror (enables file:// preview)
│   └── YYYY-MM-DD-*.md                 # Daily motivational, reflection, and story posts
├── scripts/
│   ├── build-index.mjs                 # Zero-dependency posts/experiences -> JSON/JS/RSS builder
│   ├── today-plan.mjs                  # Date, cadence & anti-duplication helper (America/New_York)
│   └── app.js                          # Theme toggle, experiences/archive UI, dialog & breathing timer
└── styles/
    └── main.css                        # Responsive editorial light/dark design system
```
