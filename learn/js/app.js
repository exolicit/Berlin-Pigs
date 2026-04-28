/* Claude Cards — swipeable AI learning feed
 * 4-direction gestures: ↑ next, ↓ previous, → save, ← archive.
 * Persists state in localStorage. iOS-optimized touch handling.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'claude-cards.v1';
  const SWIPE_THRESHOLD_X = 90;   // px before save/archive triggers
  const SWIPE_THRESHOLD_Y = 110;  // px before next/prev triggers
  const VELOCITY_THRESHOLD = 0.6; // px/ms — flick anywhere
  const VISIBLE_DEPTH = 3;        // cards rendered at once
  const HINT_VISIT_KEY = 'claude-cards.hinted';

  /** App state */
  const state = {
    cards: [],
    topics: {},
    queue: [],          // ids still in feed
    saved: [],          // ids saved (most recent first)
    archived: [],       // ids archived (most recent first)
    history: [],        // { id, from: 'queue'|'saved'|'archived' } for undo
    activeTab: 'feed',
  };

  /** DOM */
  const $ = (sel) => document.querySelector(sel);
  const dom = {
    app: $('#app'),
    cardStack: $('#cardStack'),
    feedView: $('#feedView'),
    savedView: $('#savedView'),
    archivedView: $('#archivedView'),
    savedList: $('#savedList'),
    archivedList: $('#archivedList'),
    feedEmpty: $('#feedEmpty'),
    savedEmpty: $('#savedEmpty'),
    archivedEmpty: $('#archivedEmpty'),
    topbarTitle: $('#topbarTitle'),
    resetBtn: $('#resetBtn'),
    savedBadge: $('#savedBadge'),
    hints: $('#hints'),
    tabBtns: document.querySelectorAll('.tabbar__btn'),
  };

  /* ================================
     Storage
     ================================ */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        queue: state.queue,
        saved: state.saved,
        archived: state.archived,
      }));
    } catch (e) {
      /* ignore quota/permission errors */
    }
  }

  /* ================================
     Init
     ================================ */
  async function init() {
    try {
      const res = await fetch('data/cards.json', { cache: 'no-cache' });
      const data = await res.json();
      state.cards = data.cards;
      state.topics = data.topics || {};
    } catch (e) {
      renderError('Could not load cards.');
      return;
    }

    const persisted = loadState();
    const allIds = state.cards.map((c) => c.id);
    if (persisted) {
      const known = new Set(allIds);
      state.queue = persisted.queue.filter((id) => known.has(id));
      state.saved = persisted.saved.filter((id) => known.has(id));
      state.archived = persisted.archived.filter((id) => known.has(id));
      // add any new cards not yet seen
      const seen = new Set([...state.queue, ...state.saved, ...state.archived]);
      for (const id of allIds) if (!seen.has(id)) state.queue.push(id);
    } else {
      state.queue = [...allIds];
    }

    bindTabs();
    bindReset();
    renderFeed();
    renderLists();
    updateBadge();
    maybeShowHints();
  }

  function renderError(msg) {
    dom.cardStack.innerHTML = `<div class="empty" style="position:static"><div class="empty__emoji">!</div><h2>${msg}</h2></div>`;
  }

  /* ================================
     Tabs
     ================================ */
  function bindTabs() {
    dom.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
  }

  function switchTab(tab) {
    state.activeTab = tab;
    dom.tabBtns.forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    dom.feedView.hidden = tab !== 'feed';
    dom.savedView.hidden = tab !== 'saved';
    dom.archivedView.hidden = tab !== 'archived';
    dom.topbarTitle.textContent =
      tab === 'feed' ? 'For You' : tab === 'saved' ? 'Saved' : 'Archived';
    if (tab === 'saved' || tab === 'archived') renderLists();
    if (tab === 'feed') renderFeed();
  }

  /* ================================
     Reset / undo
     ================================ */
  function bindReset() {
    dom.resetBtn.addEventListener('click', resetAll);
  }

  function resetAll() {
    if (!confirm('Reset all sorting? Saved and archived cards will return to the feed.')) return;
    state.queue = state.cards.map((c) => c.id);
    state.saved = [];
    state.archived = [];
    state.history = [];
    saveState();
    renderFeed();
    renderLists();
    updateBadge();
  }

  /* ================================
     Card rendering
     ================================ */
  function getCard(id) {
    return state.cards.find((c) => c.id === id);
  }

  function topicMeta(topic) {
    return state.topics[topic] || { label: topic, gradient: ['#666', '#333'] };
  }

  function renderFeed() {
    dom.cardStack.innerHTML = '';
    const isEmpty = state.queue.length === 0;
    dom.feedEmpty.hidden = !isEmpty;
    if (isEmpty) return;

    const visible = state.queue.slice(0, VISIBLE_DEPTH);
    // Render in reverse so the top card is appended last (paints on top via z-index)
    visible.slice().reverse().forEach((id, idxFromBack) => {
      const depth = visible.length - 1 - idxFromBack;
      const card = getCard(id);
      if (!card) return;
      const el = buildCardEl(card, depth);
      dom.cardStack.appendChild(el);
    });

    const top = dom.cardStack.querySelector('.card[data-depth="0"]');
    if (top) attachGestures(top);
  }

  function buildCardEl(card, depth) {
    const el = document.createElement('article');
    el.className = `card topic-${card.topic}`;
    el.dataset.id = card.id;
    el.dataset.depth = String(depth);

    const meta = topicMeta(card.topic);
    const codeHtml = card.code
      ? `<pre class="card__code">${escapeHtml(card.code)}</pre>`
      : '';
    const sourceHtml = card.source
      ? `<a class="card__source" href="${escapeAttr(card.source)}" target="_blank" rel="noopener noreferrer">↗ Read more</a>`
      : '';

    el.innerHTML = `
      <div class="card__stamp card__stamp--save">SAVE</div>
      <div class="card__stamp card__stamp--archive">SKIP</div>
      <div class="card__stamp card__stamp--next">NEXT ↑</div>
      <div class="card__stamp card__stamp--prev">BACK ↓</div>
      <header class="card__hero">
        <span class="card__topic">${escapeHtml(meta.label)}</span>
        <h2 class="card__title">${escapeHtml(card.title)}</h2>
        <p class="card__hook">${escapeHtml(card.hook)}</p>
      </header>
      <div class="card__body">
        <p class="card__caption">${escapeHtml(card.caption)}</p>
        ${codeHtml}
        ${sourceHtml}
      </div>
    `;
    return el;
  }

  /* ================================
     Gestures (4-direction)
     ================================ */
  function attachGestures(el) {
    let startX = 0, startY = 0;
    let dx = 0, dy = 0;
    let startTime = 0;
    let dragging = false;
    let pointerId = null;
    let bodyEl = null;
    let startedOnScrollable = false;
    let scrolledInside = false;

    const onDown = (e) => {
      // Only respond to primary pointer
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerId = e.pointerId;
      bodyEl = el.querySelector('.card__body');
      const target = e.target;
      // If touching the body (scrollable region) and it actually has overflow,
      // let it scroll vertically; we only intercept when user moves horizontally
      // or starts at the hero.
      startedOnScrollable = !!(bodyEl && bodyEl.contains(target) && bodyEl.scrollHeight > bodyEl.clientHeight + 2);
      scrolledInside = false;

      startX = e.clientX;
      startY = e.clientY;
      dx = 0; dy = 0;
      dragging = true;
      startTime = performance.now();
      el.classList.add('is-dragging');
      try { el.setPointerCapture(pointerId); } catch (_) {}
      hideHints();
    };

    const onMove = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;

      // If user is scrolling within the body content vertically, don't drag the card
      if (startedOnScrollable && !scrolledInside) {
        const absX = Math.abs(dx), absY = Math.abs(dy);
        if (absY > 6 && absY > absX * 1.4) {
          scrolledInside = true;
          el.classList.remove('is-dragging');
          return;
        }
        if (absX > 6 && absX > absY) {
          // horizontal — definitely a card drag, prevent scroll
          startedOnScrollable = false;
        } else if (absX < 6 && absY < 6) {
          return;
        }
      }
      if (scrolledInside) return;

      e.preventDefault?.();

      const rot = Math.max(-12, Math.min(12, dx / 18));
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
      el.style.opacity = String(1 - Math.min(0.35, (Math.abs(dx) + Math.abs(dy)) / 1200));

      // Direction stamps
      const absX = Math.abs(dx), absY = Math.abs(dy);
      el.classList.remove('show-save', 'show-archive', 'show-next', 'show-prev');
      if (absX > absY) {
        if (dx > 30) el.classList.add('show-save');
        else if (dx < -30) el.classList.add('show-archive');
      } else {
        if (dy < -30) el.classList.add('show-next');
        else if (dy > 30) el.classList.add('show-prev');
      }
    };

    const onUp = (e) => {
      if (!dragging) return;
      if (e.pointerId !== pointerId && e.type !== 'pointercancel') return;
      dragging = false;
      el.classList.remove('is-dragging', 'show-save', 'show-archive', 'show-next', 'show-prev');
      try { el.releasePointerCapture(pointerId); } catch (_) {}
      pointerId = null;

      if (scrolledInside) { scrolledInside = false; return; }

      const dt = Math.max(1, performance.now() - startTime);
      const vx = dx / dt;
      const vy = dy / dt;
      const absX = Math.abs(dx), absY = Math.abs(dy);
      const fastX = Math.abs(vx) > VELOCITY_THRESHOLD;
      const fastY = Math.abs(vy) > VELOCITY_THRESHOLD;

      let action = null;
      if (absX > absY) {
        if (dx > SWIPE_THRESHOLD_X || (fastX && dx > 30)) action = 'save';
        else if (dx < -SWIPE_THRESHOLD_X || (fastX && dx < -30)) action = 'archive';
      } else {
        if (dy < -SWIPE_THRESHOLD_Y || (fastY && dy < -30)) action = 'next';
        else if (dy > SWIPE_THRESHOLD_Y || (fastY && dy > 30)) action = 'prev';
      }

      if (action) {
        commitSwipe(el, action);
      } else {
        // snap back
        el.style.transform = '';
        el.style.opacity = '';
      }
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }

  function commitSwipe(el, action) {
    const id = el.dataset.id;

    // Fly off animation
    const flyMap = {
      save:    { x:  window.innerWidth + 200, y:  0,                       rot:  20 },
      archive: { x: -(window.innerWidth + 200), y: 0,                      rot: -20 },
      next:    { x:  0,                      y: -(window.innerHeight),     rot:   0 },
      prev:    { x:  0,                      y:  window.innerHeight,       rot:   0 },
    };
    const f = flyMap[action];
    el.style.transition = 'transform 0.32s cubic-bezier(0.22,1,0.36,1), opacity 0.32s ease';
    el.style.transform = `translate(${f.x}px, ${f.y}px) rotate(${f.rot}deg)`;
    el.style.opacity = '0';

    // After animation, mutate state
    setTimeout(() => {
      applyAction(id, action);
    }, 250);
  }

  function applyAction(id, action) {
    // remove from queue
    state.queue = state.queue.filter((q) => q !== id);

    if (action === 'save') {
      state.saved = [id, ...state.saved.filter((x) => x !== id)];
      state.history.push({ id, from: 'saved' });
    } else if (action === 'archive') {
      state.archived = [id, ...state.archived.filter((x) => x !== id)];
      state.history.push({ id, from: 'archived' });
    } else if (action === 'next') {
      // recycle to end so user can revisit later
      state.queue.push(id);
      state.history.push({ id, from: 'next' });
    } else if (action === 'prev') {
      // bring previously-shown card back; if no history, just put at front
      const last = state.history.length ? state.history[state.history.length - 1] : null;
      if (last) {
        // put this card back at front, then restore last
        state.queue.unshift(id);
        if (last.from === 'saved') state.saved = state.saved.filter((x) => x !== last.id);
        else if (last.from === 'archived') state.archived = state.archived.filter((x) => x !== last.id);
        state.queue.unshift(last.id);
        state.history.pop();
      } else {
        state.queue.unshift(id);
      }
    }

    saveState();
    updateBadge();
    renderFeed();
    if (action === 'save' || action === 'archive') renderLists();
  }

  /* ================================
     List views
     ================================ */
  function renderLists() {
    renderList(dom.savedList, dom.savedEmpty, state.saved, 'saved');
    renderList(dom.archivedList, dom.archivedEmpty, state.archived, 'archived');
  }

  function renderList(container, emptyEl, ids, kind) {
    container.innerHTML = '';
    if (ids.length === 0) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;
    ids.forEach((id) => {
      const card = getCard(id);
      if (!card) return;
      container.appendChild(buildListCard(card, kind));
    });
  }

  function buildListCard(card, kind) {
    const el = document.createElement('article');
    el.className = `list-card topic-${card.topic}`;
    el.dataset.id = card.id;
    const meta = topicMeta(card.topic);

    const codeHtml = card.code ? `<pre class="card__code">${escapeHtml(card.code)}</pre>` : '';
    const sourceHtml = card.source
      ? `<a class="list-card__source" href="${escapeAttr(card.source)}" target="_blank" rel="noopener noreferrer">↗ Read more</a>`
      : '';

    const restoreLabel = kind === 'saved' ? 'Unsave' : 'Restore';
    const otherLabel = kind === 'saved' ? 'Move to archive' : 'Move to saved';

    el.innerHTML = `
      <header class="list-card__hero">
        <div class="list-card__topic">${escapeHtml(meta.label)}</div>
        <h3 class="list-card__title">${escapeHtml(card.title)}</h3>
        <p class="list-card__hook">${escapeHtml(card.hook)}</p>
      </header>
      <div class="list-card__body">
        <p class="list-card__caption">${escapeHtml(card.caption)}</p>
        ${codeHtml}
        ${sourceHtml}
        <div class="list-card__actions">
          <button class="list-card__btn" data-action="restore">${restoreLabel}</button>
          <button class="list-card__btn" data-action="swap">${otherLabel}</button>
        </div>
      </div>
    `;

    el.querySelector('[data-action="restore"]').addEventListener('click', () => {
      moveBackToFeed(card.id, kind);
    });
    el.querySelector('[data-action="swap"]').addEventListener('click', () => {
      swapBucket(card.id, kind);
    });
    return el;
  }

  function moveBackToFeed(id, kind) {
    if (kind === 'saved') state.saved = state.saved.filter((x) => x !== id);
    if (kind === 'archived') state.archived = state.archived.filter((x) => x !== id);
    if (!state.queue.includes(id)) state.queue.unshift(id);
    saveState();
    renderLists();
    updateBadge();
    if (state.activeTab === 'feed') renderFeed();
  }

  function swapBucket(id, kind) {
    if (kind === 'saved') {
      state.saved = state.saved.filter((x) => x !== id);
      state.archived = [id, ...state.archived.filter((x) => x !== id)];
    } else {
      state.archived = state.archived.filter((x) => x !== id);
      state.saved = [id, ...state.saved.filter((x) => x !== id)];
    }
    saveState();
    renderLists();
    updateBadge();
  }

  /* ================================
     UI bits
     ================================ */
  function updateBadge() {
    const n = state.saved.length;
    if (n === 0) {
      dom.savedBadge.hidden = true;
    } else {
      dom.savedBadge.hidden = false;
      dom.savedBadge.textContent = String(n);
    }
  }

  function maybeShowHints() {
    if (localStorage.getItem(HINT_VISIT_KEY)) return;
    dom.hints.classList.add('is-visible');
    setTimeout(hideHints, 4000);
  }
  function hideHints() {
    if (!dom.hints.classList.contains('is-visible')) return;
    dom.hints.classList.remove('is-visible');
    try { localStorage.setItem(HINT_VISIT_KEY, '1'); } catch (_) {}
  }

  /* ================================
     Helpers
     ================================ */
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  // Prevent iOS rubber-band on background but keep scrollable areas working
  document.addEventListener('touchmove', (e) => {
    const t = e.target;
    if (t && (t.closest('.card__body') || t.closest('.view--list'))) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  // Prevent double-tap zoom
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 300) e.preventDefault();
    lastTouchEnd = now;
  }, false);

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
