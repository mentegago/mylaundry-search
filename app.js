const IMG_BASE = 'https://maimaidx.jp/maimai-mobile/img/Music/';

const CAT_MAP = {
  'POPS＆アニメ':          { label: 'POPS & Anime',        cls: 'pops',    shadow: '#cc7a00' },
  'maimai':                 { label: 'Original',            cls: 'maimai',  shadow: '#b54253' },
  'niconico＆ボーカロイド': { label: 'Niconico & Vocaloid', cls: 'nico',    shadow: '#1096dc' },
  'ゲーム＆バラエティ':     { label: 'Games & Variety',     cls: 'variety', shadow: '#4dad4e' },
  '東方Project':            { label: 'Touhou Project',      cls: 'toho',    shadow: '#905ec6' },
  'オンゲキ＆CHUNITHM':    { label: 'ONGEKI & CHUNITHM',   cls: 'gekichu', shadow: '#267fcf' },
  '宴会場':                 { label: 'Utage',               cls: 'utage',   shadow: '#8c1f6b' },
};

// Map category class to badge background color (matches outer card color)
const CAT_COLORS = {
  pops:    '#ff9c24',
  maimai:  '#ff4646',
  nico:    '#12b4ff',
  variety: '#6ae03f',
  toho:    '#ca6feb',
  gekichu: '#319df8',
  utage:   '#dc39b8',
  unknown: '#999',
};

const DIFF = ['bas', 'adv', 'exp', 'mas', 'remas'];

function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const state = {
  songs: [],
  filtered: [],
  query: '',
  category: '',
  timer: null,
};

let searchIndex = [];

// ===== DATA LOADING =====

async function loadData() {
  const resp = await fetch('./data/songs.json');
  state.songs = (await resp.json())
    .map((s, i) => ({ ...s, _idx: i }))
    .sort((a, b) => {
      // 1. NEW always on top
      if (a.date === 'NEW' && b.date !== 'NEW') return -1;
      if (b.date === 'NEW' && a.date !== 'NEW') return  1;
      // 2. sort field ascending
      const diff = Number(a.sort) - Number(b.sort);
      if (diff !== 0) return diff;
      // 3. original JSON index descending (higher index first)
      return b._idx - a._idx;
    });

  // Pre-build lowercase search index
  searchIndex = state.songs.map(s => ({
    t:  (s.title         || '').toLowerCase(),
    a:  (s.artist        || '').toLowerCase(),
    rt: (s.romaji_title  || '').toLowerCase(),
    ra: (s.romaji_artist || '').toLowerCase(),
  }));

  applyFilter();
}

// ===== SEARCH =====

function applyFilter() {
  const q = state.query.trim().toLowerCase();
  const cat = state.category;
  state.filtered = state.songs.filter((s, i) => {
    if (cat && s.catcode !== cat) return false;
    if (!q) return true;
    const idx = searchIndex[i];
    return idx.t.includes(q) || idx.a.includes(q) || idx.rt.includes(q) || idx.ra.includes(q);
  });
  renderGrid(state.filtered);
  updateCount(state.filtered.length);
}

// ===== RENDERING =====

function buildLevelPills(prefix, song) {
  return DIFF.map(d => {
    const val = song[prefix + 'lev_' + d];
    return val
      ? `<span class="lev-pill lev-${d}">${esc(val)}</span>`
      : `<span class="lev-pill lev-empty"></span>`;
  }).join('');
}

function buildLevelRows(song) {
  if (song.kanji) {
    // Utage song
    return `<div class="level-row">
      <span class="lev-pill lev-utage">${esc(song.lev_utage || '?')}</span>
      <span class="utage-kanji-pill" title="${esc(song.comment || '')}">${esc(song.kanji)}</span>
    </div>`;
  }

  const hasStd = !!(song.lev_bas || song.lev_adv || song.lev_exp || song.lev_mas);
  const hasDx  = !!(song.dx_lev_bas || song.dx_lev_adv || song.dx_lev_exp || song.dx_lev_mas);

  let html = '';
  if (hasStd) {
    html += `<div class="level-row">${buildLevelPills('', song)}<span class="type-badge std-badge">Standard</span></div>`;
  }
  if (hasDx) {
    html += `<div class="level-row">${buildLevelPills('dx_', song)}<span class="type-badge dx-badge">DX</span></div>`;
  }
  return html;
}

function buildCardHTML(song) {
  const cat = CAT_MAP[song.catcode] || { label: song.catcode || '?', cls: 'unknown', shadow: '#666' };
  const badgeBg = CAT_COLORS[cat.cls] || '#999';
  const isNew = song.date === 'NEW';

  return `<div class="song-card cat-${cat.cls}">
  <div class="card-inner">
    <div class="card-badge" style="background:${badgeBg};box-shadow:0 4px 0 0 ${cat.shadow}">${esc(cat.label)}</div>
    ${isNew ? '<span class="new-badge">NEW</span>' : ''}
    <div class="card-main">
      <img class="card-jacket"
           src="${IMG_BASE}${esc(song.image_url)}"
           alt="${esc(song.title)}"
           loading="lazy"
           width="90" height="90">
      <div class="card-info">
        <div class="card-title">${esc(song.title)}</div>
        <div class="card-romaji">${esc(song.romaji_title)}</div>
        <div class="card-artist">${esc(song.artist)}</div>
        <div class="card-romaji-artist">${esc(song.romaji_artist)}</div>
        ${(song.comment || song.en_comment) ? `<div class="card-comment">${song.comment ? `<div class="comment-jp">${esc(song.comment)}</div>` : ''}${song.en_comment ? `<div class="comment-en">${esc(song.en_comment)}</div>` : ''}</div>` : ''}
      </div>
    </div>
    <div class="card-levels">${buildLevelRows(song)}</div>
    <div class="card-footer">
      <div class="card-special">
        ${song.buddy === '○' ? '<span class="special-tag buddy">BUDDY</span>' : ''}
        ${song.key   === '○' ? '<span class="special-tag key">KEY</span>'     : ''}
      </div>
      <button class="copy-btn" data-code="${esc(song.msr_code)}">Copy Request Code</button>
    </div>
  </div>
</div>`;
}

// Incremented on every new render call; stale RAF callbacks check against this
// to abort themselves if a newer render has started.
let renderToken = 0;

function renderGrid(songs) {
  const grid = document.getElementById('song-grid');
  const token = ++renderToken;
  const CHUNK = 40;
  let index = 0;

  grid.innerHTML = songs.length === 0
    ? '<div class="no-results">No songs found. Try a different search!</div>'
    : '';

  if (songs.length === 0) return;

  function renderChunk() {
    if (token !== renderToken) return; // a newer render started, bail out
    grid.insertAdjacentHTML('beforeend', songs.slice(index, index + CHUNK).map(buildCardHTML).join(''));
    index += CHUNK;
    if (index < songs.length) requestAnimationFrame(renderChunk);
  }

  requestAnimationFrame(renderChunk);
}

function updateCount(_n) {}

// ===== COPY =====

let toastTimer;

function showToast(msg) {
  const toast = document.getElementById('copy-toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function copyCode(btn, code) {
  const text = `!msr ${code}`;
  const orig = btn.textContent;

  const onSuccess = () => {
    btn.classList.add('copied');
    btn.textContent = '✓ Copied!';
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.textContent = orig;
    }, 1800);
    showToast('✓ Copied to clipboard!');
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
  } else {
    fallbackCopy(text, onSuccess);
  }
}

function fallbackCopy(text, callback) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try { document.execCommand('copy'); callback(); } catch (e) {}
  document.body.removeChild(ta);
}

// ===== INIT =====

document.addEventListener('DOMContentLoaded', () => {
  loadData();

  // Search input
  const searchInput = document.getElementById('search-input');
  searchInput.addEventListener('input', () => {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.query = searchInput.value;
      applyFilter();
    }, 200);
  });

  // Category filter buttons
  const catFilter = document.getElementById('cat-filter');

  const catEntries = [
    { catcode: '', label: 'All', color: '#a07cc0' },
    ...Object.entries(CAT_MAP).map(([catcode, info]) => ({
      catcode,
      label: info.label,
      color: CAT_COLORS[info.cls] || '#999',
    })),
  ];

  catEntries.forEach(({ catcode, label, color }) => {
    const btn = document.createElement('button');
    btn.className = 'cat-btn' + (catcode === '' ? ' active' : '');
    btn.dataset.cat = catcode;
    btn.dataset.color = color;
    btn.textContent = label;
    catFilter.appendChild(btn);
  });

  function syncCatStyles() {
    catFilter.querySelectorAll('.cat-btn').forEach(b => {
      const active = b.classList.contains('active');
      b.style.background  = active ? b.dataset.color : '';
      b.style.borderColor = b.dataset.color;
      b.style.color       = active ? '#fff' : b.dataset.color;
    });
  }
  syncCatStyles();

  catFilter.addEventListener('click', e => {
    const btn = e.target.closest('.cat-btn');
    if (!btn) return;
    catFilter.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.category = btn.dataset.cat;
    syncCatStyles();
    applyFilter();
  });

  // Copy button — event delegation on grid
  document.getElementById('song-grid').addEventListener('click', e => {
    const btn = e.target.closest('.copy-btn');
    if (!btn) return;
    copyCode(btn, btn.dataset.code);
  });
});
