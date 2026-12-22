(function () {
  'use strict';

  const BASE_TITLE = 'Prana Positivity | Daily Motivation & Meditation';
  const PAGE_SIZE = 9;
  const STORAGE_KEY = 'color-scheme';

  const state = {
    posts: [],
    filteredPosts: [],
    experiences: [],
    activeExperienceCategory: 'All',
    featuredIndex: 0,
    dialogIndex: -1,
    visibleCount: PAGE_SIZE,
    searchQuery: '',
    activeCategory: 'All',
    activeMonth: '',
  };

  /* --------------------------------------------------------------------------
   * Theme toggle (two-state override respecting system preference)
   * ------------------------------------------------------------------------ */
  function initThemeToggle() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const toggleBtn = document.getElementById('theme-toggle');
    if (!meta || !toggleBtn) return;

    const systemQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function readStoredScheme() {
      try {
        const val = localStorage.getItem(STORAGE_KEY);
        return val === 'light' || val === 'dark' ? val : null;
      } catch {
        return null;
      }
    }

    function applyMeta(stored) {
      meta.content = stored ?? 'light dark';
    }

    toggleBtn.addEventListener('click', () => {
      const systemScheme = systemQuery.matches ? 'dark' : 'light';
      const storedScheme = readStoredScheme();
      const renderedScheme = storedScheme ?? systemScheme;
      const targetScheme = renderedScheme === 'dark' ? 'light' : 'dark';

      try {
        if (targetScheme !== systemScheme) {
          localStorage.setItem(STORAGE_KEY, targetScheme);
          applyMeta(targetScheme);
        } else {
          localStorage.removeItem(STORAGE_KEY);
          applyMeta(null);
        }
      } catch {
        applyMeta(targetScheme !== systemScheme ? targetScheme : null);
      }
    });

    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY) {
        const next = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
        applyMeta(next);
      }
    });
  }

  /* --------------------------------------------------------------------------
   * Location-agnostic calendar date formatting
   * ------------------------------------------------------------------------ */
  function formatCalendarDate(isoDate, style = 'long') {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';

    const options =
      style === 'long'
        ? { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
        : { year: 'numeric', month: 'short', day: 'numeric' };

    if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
      try {
        return Temporal.PlainDate.from(isoDate).toLocaleString(undefined, options);
      } catch {
        // Fall through to UTC-pinned Intl formatting
      }
    }

    const [year, month, day] = isoDate.split('-').map(Number);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(utcDate);
  }

  function formatMonthLabel(yearMonth) {
    if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth || '';
    const [year, month] = yearMonth.split('-').map(Number);
    const options = { year: 'numeric', month: 'long' };

    if (typeof Temporal !== 'undefined' && Temporal.PlainYearMonth) {
      try {
        return Temporal.PlainYearMonth.from({ year, month, calendar: 'iso8601' }).toLocaleString(undefined, options);
      } catch {
        // Fall through to UTC-pinned Intl formatting
      }
    }

    const utcDate = new Date(Date.UTC(year, month - 1, 1));
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(utcDate);
  }

  /* --------------------------------------------------------------------------
   * Helpers
   * ------------------------------------------------------------------------ */
  function getCategoryTheme(category) {
    const key = String(category || '').trim().toLowerCase();
    switch (key) {
      case 'motivation':
        return 'motivation';
      case 'mindfulness':
        return 'mindfulness';
      case 'meditation':
        return 'meditation';
      case 'evening':
        return 'evening';
      case 'story':
        return 'story';
      case 'sound':
        return 'sound';
      default:
        return 'reflection';
    }
  }

  function stripHtml(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';
    return (temp.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function flashStatus(el, message) {
    if (!el) return;
    el.textContent = message;
    window.clearTimeout(el._timer);
    el._timer = window.setTimeout(() => {
      el.textContent = '';
    }, 3200);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy textarea fallback
      }
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }

  function buildPostUrl(slug) {
    const url = new URL(window.location.href);
    url.searchParams.set('post', slug);
    url.hash = '';
    return url.toString();
  }

  function updatePostQueryParam(slug, mode = 'push') {
    const url = new URL(window.location.href);
    if (slug) {
      url.searchParams.set('post', slug);
    } else {
      url.searchParams.delete('post');
    }

    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next === current) return;

    if (mode === 'replace') {
      window.history.replaceState({ post: slug || null }, '', next);
    } else {
      window.history.pushState({ post: slug || null }, '', next);
    }
  }

  function renderTags(container, tags) {
    if (!container) return;
    container.innerHTML = '';
    if (!Array.isArray(tags) || tags.length === 0) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    for (const tag of tags) {
      const li = document.createElement('li');
      li.className = 'tag-item';
      li.textContent = `#${tag}`;
      container.appendChild(li);
    }
  }

  function renderVideoFacade(container, youtubeId, title) {
    if (!container) return;
    container.innerHTML = '';
    if (!youtubeId || !/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) {
      container.hidden = true;
      return;
    }

    container.hidden = false;
    const facade = document.createElement('div');
    facade.className = 'video-facade';

    const desc = document.createElement('p');
    desc.textContent = `Accompanying video visualization for “${title}”. Loaded from YouTube only when you choose to play.`;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn btn-primary';
    playBtn.textContent = 'Play visualization';
    playBtn.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`;
      iframe.title = `${title} — Prana Positivity Video`;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';
      container.innerHTML = '';
      container.appendChild(iframe);
    });

    facade.append(desc, playBtn);
    container.appendChild(facade);
  }

  /* --------------------------------------------------------------------------
   * Data loading
   * ------------------------------------------------------------------------ */
  async function loadPosts() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('posts/index.json', { cache: 'no-cache' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.posts)) return data.posts;
        }
      } catch {
        // Fallback to pre-bundled script payload
      }
    }

    if (window.__PRANA_POSTS__ && Array.isArray(window.__PRANA_POSTS__.posts)) {
      return window.__PRANA_POSTS__.posts;
    }

    return [];
  }

  async function loadExperiences() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('experiences/index.json', { cache: 'no-cache' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.experiences)) return data.experiences;
        }
      } catch {
        // Fallback to pre-bundled script payload
      }
    }

    if (window.__PRANA_EXPERIENCES__ && Array.isArray(window.__PRANA_EXPERIENCES__.experiences)) {
      return window.__PRANA_EXPERIENCES__.experiences;
    }

    return [];
  }

  /* --------------------------------------------------------------------------
   * Interactive Experiences Section
   * ------------------------------------------------------------------------ */
  function updateExperienceFilterStates() {
    const buttons = document.querySelectorAll('#experience-filters .chip-btn');
    for (const btn of buttons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.experienceCategory === state.activeExperienceCategory));
    }
  }

  function populateExperienceFilters() {
    const container = document.getElementById('experience-filters');
    const subtitle = document.getElementById('experiences-subtitle');
    if (!container) return;

    if (subtitle && state.experiences.length > 0) {
      const count = state.experiences.length;
      subtitle.textContent = `Explore ${count} calming ${count === 1 ? 'experience' : 'experiences'} — soundscapes, meditation tools, and gentle relaxation games.`;
    }

    const categories = [];
    for (const exp of state.experiences) {
      if (exp.category && !categories.includes(exp.category)) {
        categories.push(exp.category);
      }
    }

    container.innerHTML = '';
    if (categories.length < 2) {
      container.hidden = true;
      return;
    }

    container.hidden = false;
    for (const category of ['All', ...categories]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.dataset.experienceCategory = category;
      btn.setAttribute('aria-pressed', String(category === state.activeExperienceCategory));
      btn.textContent = category;
      btn.addEventListener('click', () => {
        state.activeExperienceCategory = category;
        updateExperienceFilterStates();
        renderExperiences();
      });
      container.appendChild(btn);
    }
  }

  function renderExperiences() {
    const grid = document.getElementById('experiences-grid');
    const emptyState = document.getElementById('experiences-empty');
    if (!grid || !emptyState) return;

    const visible =
      state.activeExperienceCategory === 'All'
        ? state.experiences
        : state.experiences.filter((exp) => exp.category === state.activeExperienceCategory);

    grid.innerHTML = '';
    if (visible.length === 0) {
      grid.hidden = true;
      emptyState.hidden = false;
      return;
    }

    grid.hidden = false;
    emptyState.hidden = true;

    for (const exp of visible) {
      const li = document.createElement('li');
      li.className = 'experience-item';

      const theme = getCategoryTheme(exp.category);
      const card = document.createElement('article');
      card.className = 'experience-card';
      card.dataset.accent = exp.accent === 'gold' ? 'gold' : 'sage';
      card.dataset.categoryTheme = theme;

      const meta = document.createElement('div');
      meta.className = 'card-meta';

      const dateGroup = document.createElement('div');
      dateGroup.className = 'card-date-group';

      const time = document.createElement('time');
      time.dateTime = exp.date;
      time.textContent = formatCalendarDate(exp.date, 'short');
      dateGroup.appendChild(time);

      if (exp.duration) {
        const dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        dot.textContent = '·';
        const dur = document.createElement('span');
        dur.textContent = exp.duration;
        dateGroup.append(dot, dur);
      }

      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.dataset.categoryTheme = theme;
      pill.textContent = exp.category;

      meta.append(dateGroup, pill);

      const title = document.createElement('h3');
      title.className = 'card-title';
      title.textContent = exp.title;

      const summary = document.createElement('p');
      summary.className = 'card-excerpt';
      summary.textContent = exp.summary;

      const tagsEl = document.createElement('ul');
      tagsEl.className = 'tag-list';
      renderTags(tagsEl, exp.tags);

      const footer = document.createElement('div');
      footer.className = 'card-footer';

      const openLink = document.createElement('a');
      openLink.href = exp.href;
      openLink.className = 'card-open-btn';
      openLink.innerHTML = '<span>Open experience</span><span aria-hidden="true">→</span>';

      footer.appendChild(openLink);
      card.append(meta, title, summary, tagsEl, footer);
      li.appendChild(card);
      grid.appendChild(li);
    }
  }

  /* --------------------------------------------------------------------------
   * Featured Daily Reflection
   * ------------------------------------------------------------------------ */
  function renderFeatured(index) {
    if (state.posts.length === 0) {
      document.getElementById('main-heading').textContent = 'Daily Reflections Coming Soon';
      document.getElementById('featured-affirmation').textContent =
        'Add a Markdown file to posts/ to share your first daily motivation or meditation.';
      return;
    }

    const clamped = Math.max(0, Math.min(index, state.posts.length - 1));
    state.featuredIndex = clamped;
    const post = state.posts[clamped];

    const eyebrow = document.getElementById('featured-eyebrow');
    const dateEl = document.getElementById('featured-date');
    const heading = document.getElementById('main-heading');
    const categoryEl = document.getElementById('featured-category');
    const durationEl = document.getElementById('featured-duration');
    const affirmationCard = document.getElementById('featured-affirmation-card');
    const affirmationEl = document.getElementById('featured-affirmation');
    const proseEl = document.getElementById('featured-prose');
    const videoEl = document.getElementById('featured-video');
    const promptCard = document.getElementById('featured-prompt-card');
    const promptEl = document.getElementById('featured-prompt');
    const tagsEl = document.getElementById('featured-tags');
    const prevBtn = document.getElementById('prev-day-btn');
    const nextBtn = document.getElementById('next-day-btn');
    const latestBtn = document.getElementById('latest-day-btn');

    const theme = getCategoryTheme(post.category);
    document.getElementById('today').dataset.categoryTheme = theme;
    eyebrow.textContent = clamped === 0 ? 'Latest Reflection' : 'From the Archive';
    dateEl.dateTime = post.date;
    dateEl.textContent = formatCalendarDate(post.date, 'long');
    heading.textContent = post.title;
    categoryEl.dataset.categoryTheme = theme;
    categoryEl.textContent = post.category;
    durationEl.textContent = post.duration ? `${post.duration} practice` : 'Daily practice';

    if (post.affirmation) {
      affirmationCard.hidden = false;
      affirmationEl.textContent = `“${post.affirmation}”`;
    } else {
      affirmationCard.hidden = true;
    }

    proseEl.innerHTML = post.html || '';
    renderVideoFacade(videoEl, post.youtubeId, post.title);

    if (post.prompt) {
      promptCard.hidden = false;
      promptEl.textContent = post.prompt;
    } else {
      promptCard.hidden = true;
    }

    renderTags(tagsEl, post.tags);

    // Posts are sorted newest-first: older = index + 1, newer = index - 1
    prevBtn.disabled = clamped >= state.posts.length - 1;
    nextBtn.disabled = clamped <= 0;
    latestBtn.hidden = clamped === 0;
  }

  /* --------------------------------------------------------------------------
   * Archive Search, Filters & Pagination
   * ------------------------------------------------------------------------ */
  function populateFilters() {
    const categoryContainer = document.getElementById('category-filters');
    const monthSelect = document.getElementById('archive-month');
    const subtitle = document.getElementById('archive-subtitle');

    if (subtitle) {
      const count = state.posts.length;
      subtitle.textContent = `Explore ${count} daily ${count === 1 ? 'reflection' : 'reflections'}, affirmations, and guided practices.`;
    }

    // Categories
    const categories = ['All'];
    for (const post of state.posts) {
      if (post.category && !categories.includes(post.category)) {
        categories.push(post.category);
      }
    }

    categoryContainer.innerHTML = '';
    for (const category of categories) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.dataset.category = category;
      if (category !== 'All') {
        btn.dataset.categoryTheme = getCategoryTheme(category);
      }
      btn.setAttribute('aria-pressed', String(category === state.activeCategory));
      btn.textContent = category;
      btn.addEventListener('click', () => {
        state.activeCategory = category;
        state.visibleCount = PAGE_SIZE;
        updateCategoryButtonStates();
        applyArchiveFilters();
      });
      categoryContainer.appendChild(btn);
    }

    // Months
    const months = [];
    for (const post of state.posts) {
      const ym = post.date ? post.date.slice(0, 7) : '';
      if (ym && !months.includes(ym)) months.push(ym);
    }

    monthSelect.innerHTML = '<option value="">All months</option>';
    for (const ym of months) {
      const opt = document.createElement('option');
      opt.value = ym;
      opt.textContent = formatMonthLabel(ym);
      monthSelect.appendChild(opt);
    }
  }

  function updateCategoryButtonStates() {
    const buttons = document.querySelectorAll('#category-filters .chip-btn');
    for (const btn of buttons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.category === state.activeCategory));
    }
  }

  function applyArchiveFilters() {
    const q = state.searchQuery.trim().toLowerCase();
    const cat = state.activeCategory;
    const month = state.activeMonth;

    state.filteredPosts = state.posts.filter((post) => {
      if (cat !== 'All' && post.category !== cat) return false;
      if (month && !post.date.startsWith(month)) return false;
      if (!q) return true;

      const haystack = [
        post.title,
        post.affirmation,
        post.excerpt,
        post.category,
        post.prompt,
        (post.tags || []).join(' '),
        post._plainText || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });

    renderArchive();
  }

  function renderArchive() {
    const grid = document.getElementById('archive-grid');
    const status = document.getElementById('archive-status');
    const emptyState = document.getElementById('archive-empty');
    const loadMoreBtn = document.getElementById('load-more-btn');
    const clearBtn = document.getElementById('clear-filters-btn');

    const hasFilters =
      state.searchQuery.trim() !== '' || state.activeCategory !== 'All' || state.activeMonth !== '';
    clearBtn.hidden = !hasFilters;

    const total = state.filteredPosts.length;
    const showing = Math.min(state.visibleCount, total);

    if (total === 0) {
      status.textContent = '0 reflections found.';
    } else if (hasFilters) {
      status.textContent = `Showing ${showing} of ${total} matching ${total === 1 ? 'reflection' : 'reflections'}.`;
    } else {
      status.textContent = `Showing ${showing} of ${total} archived ${total === 1 ? 'reflection' : 'reflections'}.`;
    }

    grid.innerHTML = '';
    if (total === 0) {
      grid.hidden = true;
      emptyState.hidden = false;
      loadMoreBtn.hidden = true;
      return;
    }

    grid.hidden = false;
    emptyState.hidden = true;

    const slice = state.filteredPosts.slice(0, state.visibleCount);
    for (const post of slice) {
      const li = document.createElement('li');
      li.className = 'archive-item';

      const theme = getCategoryTheme(post.category);
      const card = document.createElement('article');
      card.className = 'archive-card';
      card.dataset.categoryTheme = theme;

      const meta = document.createElement('div');
      meta.className = 'card-meta';

      const dateGroup = document.createElement('div');
      dateGroup.className = 'card-date-group';

      const time = document.createElement('time');
      time.dateTime = post.date;
      time.textContent = formatCalendarDate(post.date, 'short');
      dateGroup.appendChild(time);

      if (post.duration) {
        const dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        dot.textContent = '·';
        const dur = document.createElement('span');
        dur.textContent = post.duration;
        dateGroup.append(dot, dur);
      }

      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.dataset.categoryTheme = theme;
      pill.textContent = post.category;

      meta.append(dateGroup, pill);

      const title = document.createElement('h3');
      title.className = 'card-title';
      title.textContent = post.title;

      card.append(meta, title);

      if (post.affirmation) {
        const aff = document.createElement('p');
        aff.className = 'card-affirmation';
        aff.textContent = `“${post.affirmation}”`;
        card.appendChild(aff);
      }

      const excerpt = document.createElement('p');
      excerpt.className = 'card-excerpt';
      excerpt.textContent = post.excerpt;
      card.appendChild(excerpt);

      const footer = document.createElement('div');
      footer.className = 'card-footer';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'card-open-btn';
      openBtn.setAttribute('aria-label', `Read reflection: ${post.title}`);
      openBtn.innerHTML = '<span>Read reflection</span><span aria-hidden="true">→</span>';
      openBtn.addEventListener('click', () => {
        const fullIdx = state.posts.findIndex((item) => item.slug === post.slug);
        if (fullIdx !== -1) openPostDialog(fullIdx, true);
      });

      footer.appendChild(openBtn);
      card.appendChild(footer);
      li.appendChild(card);
      grid.appendChild(li);
    }

    loadMoreBtn.hidden = state.visibleCount >= total;
  }

  function clearArchiveFilters() {
    state.searchQuery = '';
    state.activeCategory = 'All';
    state.activeMonth = '';
    state.visibleCount = PAGE_SIZE;

    document.getElementById('archive-search').value = '';
    document.getElementById('archive-month').value = '';
    updateCategoryButtonStates();
    applyArchiveFilters();
  }

  /* --------------------------------------------------------------------------
   * Native Modal Reader Dialog
   * ------------------------------------------------------------------------ */
  function renderDialogContent(index) {
    const post = state.posts[index];
    if (!post) return;
    state.dialogIndex = index;

    const dateEl = document.getElementById('dialog-date');
    const categoryEl = document.getElementById('dialog-category');
    const durationEl = document.getElementById('dialog-duration');
    const titleEl = document.getElementById('dialog-title');
    const affCard = document.getElementById('dialog-affirmation-card');
    const affEl = document.getElementById('dialog-affirmation');
    const proseEl = document.getElementById('dialog-prose');
    const videoEl = document.getElementById('dialog-video');
    const promptCard = document.getElementById('dialog-prompt-card');
    const promptEl = document.getElementById('dialog-prompt');
    const tagsEl = document.getElementById('dialog-tags');
    const prevBtn = document.getElementById('dialog-prev-btn');
    const nextBtn = document.getElementById('dialog-next-btn');
    const bodyEl = document.querySelector('#post-dialog .dialog-body');

    const theme = getCategoryTheme(post.category);
    document.getElementById('post-dialog').dataset.categoryTheme = theme;
    dateEl.dateTime = post.date;
    dateEl.textContent = formatCalendarDate(post.date, 'long');
    categoryEl.dataset.categoryTheme = theme;
    categoryEl.textContent = post.category;
    durationEl.textContent = post.duration ? `${post.duration} practice` : '';
    titleEl.textContent = post.title;

    if (post.affirmation) {
      affCard.hidden = false;
      affEl.textContent = `“${post.affirmation}”`;
    } else {
      affCard.hidden = true;
    }

    proseEl.innerHTML = post.html || '';
    renderVideoFacade(videoEl, post.youtubeId, post.title);

    if (post.prompt) {
      promptCard.hidden = false;
      promptEl.textContent = post.prompt;
    } else {
      promptCard.hidden = true;
    }

    renderTags(tagsEl, post.tags);

    prevBtn.disabled = index >= state.posts.length - 1;
    nextBtn.disabled = index <= 0;

    if (bodyEl) bodyEl.scrollTop = 0;
    document.title = `${post.title} | Prana Positivity`;
  }

  function openPostDialog(index, syncHistory = true) {
    const dialog = document.getElementById('post-dialog');
    const post = state.posts[index];
    if (!dialog || !post) return;

    renderDialogContent(index);
    if (!dialog.open) {
      dialog.showModal();
    }
    if (syncHistory) {
      updatePostQueryParam(post.slug, 'push');
    }
  }

  function initDialogFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const outside = (event, dialog) => {
      const r = dialog.getBoundingClientRect();
      return (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      );
    };

    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  /* --------------------------------------------------------------------------
   * Guided Breathing Timer
   * ------------------------------------------------------------------------ */
  function initBreathingGuide() {
    const PATTERNS = {
      box: {
        hint: 'Inhale 4s · Hold 4s · Exhale 4s · Rest 4s',
        steps: [
          { label: 'Inhale gently', duration: 4, scale: 1.28, phase: 'inhale' },
          { label: 'Hold softly', duration: 4, scale: 1.28, phase: 'hold' },
          { label: 'Exhale slowly', duration: 4, scale: 0.92, phase: 'exhale' },
          { label: 'Rest in stillness', duration: 4, scale: 0.92, phase: 'rest' },
        ],
      },
      calm: {
        hint: 'Inhale 4s · Hold 7s · Exhale 8s',
        steps: [
          { label: 'Inhale gently', duration: 4, scale: 1.3, phase: 'inhale' },
          { label: 'Hold softly', duration: 7, scale: 1.3, phase: 'hold' },
          { label: 'Exhale slowly', duration: 8, scale: 0.9, phase: 'exhale' },
        ],
      },
      coherent: {
        hint: 'Inhale 5s · Exhale 5s',
        steps: [
          { label: 'Inhale gently', duration: 5, scale: 1.26, phase: 'inhale' },
          { label: 'Exhale slowly', duration: 5, scale: 0.92, phase: 'exhale' },
        ],
      },
    };

    const halo = document.getElementById('breath-halo');
    const phaseEl = document.getElementById('breath-phase');
    const hintEl = document.getElementById('breath-pattern-hint');
    const timerEl = document.getElementById('breath-timer');
    const liveEl = document.getElementById('breath-live');
    const toggleBtn = document.getElementById('breath-toggle-btn');
    const resetBtn = document.getElementById('breath-reset-btn');
    const chimeCheckbox = document.getElementById('breath-chime');
    const patternButtons = document.querySelectorAll('[data-pattern]');
    const durationButtons = document.querySelectorAll('[data-duration]');

    let patternKey = 'box';
    let sessionSeconds = 180;
    let remainingSeconds = sessionSeconds;
    let running = false;
    let stepIndex = 0;
    let stepElapsed = 0;
    let intervalId = null;
    let audioCtx = null;

    function formatClock(totalSeconds) {
      const clamped = Math.max(0, Math.round(totalSeconds));
      const mins = Math.floor(clamped / 60);
      const secs = clamped % 60;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    function playGentleChime(frequency = 432) {
      if (!chimeCheckbox || !chimeCheckbox.checked) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!audioCtx) audioCtx = new AudioContextClass();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(frequency, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 2.5);
      } catch {
        // Silently ignore if audio output is unavailable
      }
    }

    function setHaloStep(step) {
      halo.style.setProperty('--breath-duration', `${step.duration}s`);
      halo.style.setProperty('--breath-scale', String(step.scale));
      halo.dataset.phase = step.phase || 'idle';
      phaseEl.textContent = step.label;
      liveEl.textContent = step.label;
    }

    function resetSession() {
      window.clearInterval(intervalId);
      intervalId = null;
      running = false;
      stepIndex = 0;
      stepElapsed = 0;
      remainingSeconds = sessionSeconds;
      halo.style.setProperty('--breath-duration', '0.8s');
      halo.style.setProperty('--breath-scale', '1');
      halo.dataset.phase = 'idle';
      phaseEl.textContent = 'Ready';
      hintEl.textContent = PATTERNS[patternKey].hint;
      timerEl.textContent = formatClock(remainingSeconds);
      toggleBtn.textContent = 'Begin';
    }

    function startSession() {
      if (remainingSeconds <= 0) {
        remainingSeconds = sessionSeconds;
        stepIndex = 0;
        stepElapsed = 0;
      }

      running = true;
      toggleBtn.textContent = 'Pause';
      const steps = PATTERNS[patternKey].steps;
      if (stepElapsed === 0) {
        setHaloStep(steps[stepIndex]);
        playGentleChime(432);
      }

      intervalId = window.setInterval(() => {
        remainingSeconds -= 1;
        timerEl.textContent = formatClock(remainingSeconds);

        if (remainingSeconds <= 0) {
          window.clearInterval(intervalId);
          intervalId = null;
          running = false;
          halo.style.setProperty('--breath-duration', '1.4s');
          halo.style.setProperty('--breath-scale', '1');
          halo.dataset.phase = 'idle';
          phaseEl.textContent = 'Session complete';
          liveEl.textContent = 'Breathing session complete. Notice how you feel.';
          toggleBtn.textContent = 'Begin again';
          playGentleChime(528);
          return;
        }

        stepElapsed += 1;
        const currentSteps = PATTERNS[patternKey].steps;
        if (stepElapsed >= currentSteps[stepIndex].duration) {
          stepElapsed = 0;
          stepIndex = (stepIndex + 1) % currentSteps.length;
          setHaloStep(currentSteps[stepIndex]);
        }
      }, 1000);
    }

    function pauseSession() {
      window.clearInterval(intervalId);
      intervalId = null;
      running = false;
      halo.dataset.phase = 'idle';
      toggleBtn.textContent = 'Resume';
      phaseEl.textContent = 'Paused';
      liveEl.textContent = 'Breathing practice paused';
    }

    toggleBtn.addEventListener('click', () => {
      if (running) {
        pauseSession();
      } else {
        startSession();
      }
    });

    resetBtn.addEventListener('click', resetSession);

    for (const btn of patternButtons) {
      btn.addEventListener('click', () => {
        patternKey = btn.dataset.pattern;
        for (const b of patternButtons) {
          b.setAttribute('aria-pressed', String(b === btn));
        }
        resetSession();
      });
    }

    for (const btn of durationButtons) {
      btn.addEventListener('click', () => {
        sessionSeconds = Number(btn.dataset.duration);
        for (const b of durationButtons) {
          b.setAttribute('aria-pressed', String(b === btn));
        }
        resetSession();
      });
    }

    resetSession();
  }

  /* --------------------------------------------------------------------------
   * Initialization
   * ------------------------------------------------------------------------ */
  async function init() {
    initThemeToggle();
    initDialogFallback();
    initBreathingGuide();

    const [loaded, loadedExperiences] = await Promise.all([loadPosts(), loadExperiences()]);
    state.posts = loaded.map((post) => ({
      ...post,
      _plainText: stripHtml(post.html),
    }));
    state.experiences = loadedExperiences;

    renderFeatured(0);
    populateExperienceFilters();
    renderExperiences();
    populateFilters();
    applyArchiveFilters();

    // Featured day controls
    document.getElementById('prev-day-btn').addEventListener('click', () => {
      renderFeatured(state.featuredIndex + 1);
      document.getElementById('today').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('next-day-btn').addEventListener('click', () => {
      renderFeatured(state.featuredIndex - 1);
      document.getElementById('today').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('latest-day-btn').addEventListener('click', () => {
      renderFeatured(0);
    });

    document.getElementById('featured-copy-btn').addEventListener('click', async () => {
      const post = state.posts[state.featuredIndex];
      if (!post || !post.affirmation) return;
      const ok = await copyText(post.affirmation);
      flashStatus(
        document.getElementById('action-status'),
        ok ? 'Affirmation copied.' : 'Could not copy automatically.'
      );
    });

    document.getElementById('featured-share-btn').addEventListener('click', async () => {
      const post = state.posts[state.featuredIndex];
      if (!post) return;
      const ok = await copyText(buildPostUrl(post.slug));
      flashStatus(
        document.getElementById('action-status'),
        ok ? 'Reflection link copied.' : 'Could not copy link.'
      );
    });

    // Archive controls
    document.getElementById('archive-search').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.visibleCount = PAGE_SIZE;
      applyArchiveFilters();
    });

    document.getElementById('archive-month').addEventListener('change', (e) => {
      state.activeMonth = e.target.value;
      state.visibleCount = PAGE_SIZE;
      applyArchiveFilters();
    });

    document.getElementById('clear-filters-btn').addEventListener('click', clearArchiveFilters);
    document.getElementById('empty-reset-btn').addEventListener('click', clearArchiveFilters);

    document.getElementById('load-more-btn').addEventListener('click', () => {
      state.visibleCount += PAGE_SIZE;
      renderArchive();
    });

    // Dialog controls
    const dialog = document.getElementById('post-dialog');
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      document.title = BASE_TITLE;
      document.getElementById('dialog-video').innerHTML = '';
      updatePostQueryParam(null, 'replace');
    });

    document.getElementById('dialog-prev-btn').addEventListener('click', () => {
      if (state.dialogIndex < state.posts.length - 1) {
        const nextIdx = state.dialogIndex + 1;
        renderDialogContent(nextIdx);
        updatePostQueryParam(state.posts[nextIdx].slug, 'replace');
      }
    });

    document.getElementById('dialog-next-btn').addEventListener('click', () => {
      if (state.dialogIndex > 0) {
        const nextIdx = state.dialogIndex - 1;
        renderDialogContent(nextIdx);
        updatePostQueryParam(state.posts[nextIdx].slug, 'replace');
      }
    });

    document.getElementById('dialog-copy-btn').addEventListener('click', async () => {
      const post = state.posts[state.dialogIndex];
      if (!post || !post.affirmation) return;
      const ok = await copyText(post.affirmation);
      flashStatus(
        document.getElementById('dialog-action-status'),
        ok ? 'Affirmation copied.' : 'Could not copy automatically.'
      );
    });

    document.getElementById('dialog-share-btn').addEventListener('click', async () => {
      const post = state.posts[state.dialogIndex];
      if (!post) return;
      const ok = await copyText(buildPostUrl(post.slug));
      flashStatus(
        document.getElementById('dialog-action-status'),
        ok ? 'Permalink copied.' : 'Could not copy link.'
      );
    });

    // Deep-link handling (?post=<slug>)
    function syncDialogFromUrl() {
      const slug = new URLSearchParams(window.location.search).get('post');
      if (!slug) {
        if (dialog.open) dialog.close();
        return;
      }
      const idx = state.posts.findIndex((p) => p.slug === slug);
      if (idx !== -1) {
        openPostDialog(idx, false);
      }
    }

    syncDialogFromUrl();
    window.addEventListener('popstate', syncDialogFromUrl);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
