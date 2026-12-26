'use strict';

(() => {
  const APP_SLUG = 'high-low-stage';
  const LANG_KEY = 'high-low-stage.language';
  const PREFS_KEY = 'high-low-stage.prefs';
  const STATE_KEY = 'high-low-stage.state';

  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
  const SUIT_SYMBOL = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
  const SUIT_KEY = { spades: 'suitSpades', hearts: 'suitHearts', diamonds: 'suitDiamonds', clubs: 'suitClubs' };
  const RED_SUITS = new Set(['hearts', 'diamonds']);
  const MULTIPLIERS = [1, 2, 4, 8, 16];
  const BASE_PRIZES = [500, 1000, 2000, 5000, 10000];

  const el = id => document.getElementById(id);
  const helpDialog = el('helpDialog');

  // --- Safe browser storage helpers ---
  function readStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  function removeStorage(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  function safeParseJson(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  // --- RNG & Deck ---
  function randInt(max) {
    if (max <= 1) return 0;
    try {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] % max;
      }
    } catch {}
    return Math.floor(Math.random() * max);
  }

  function rankLabel(rank) {
    if (rank === 1) return 'A';
    if (rank === 11) return 'J';
    if (rank === 12) return 'Q';
    if (rank === 13) return 'K';
    return String(rank);
  }

  function makeDeck() {
    const cards = [];
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) cards.push({ rank, suit });
    }
    for (let i = cards.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      const tmp = cards[i];
      cards[i] = cards[j];
      cards[j] = tmp;
    }
    return cards;
  }

  function isValidCard(c) {
    return Boolean(c && typeof c === 'object' && Number.isInteger(c.rank) && c.rank >= 1 && c.rank <= 13 && SUITS.includes(c.suit));
  }

  // --- Defaults & State ---
  const defaultPrefs = {
    guard: true,
    basePrize: 1000,
    pace: 'drama',
    theme: 'light',
    sound: true
  };

  let prefs = { ...defaultPrefs };
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!choice) choice = matchLanguage(readStorage(LANG_KEY));

  function loadPrefs() {
    const parsed = safeParseJson(readStorage(PREFS_KEY));
    if (!parsed || typeof parsed !== 'object') return;
    if (typeof parsed.guard === 'boolean') prefs.guard = parsed.guard;
    if (BASE_PRIZES.includes(Number(parsed.basePrize))) prefs.basePrize = Number(parsed.basePrize);
    if (parsed.pace === 'drama' || parsed.pace === 'instant') prefs.pace = parsed.pace;
    if (parsed.theme === 'light' || parsed.theme === 'dark') prefs.theme = parsed.theme;
    if (typeof parsed.sound === 'boolean') prefs.sound = parsed.sound;
  }

  function savePrefs() {
    writeStorage(PREFS_KEY, JSON.stringify(prefs));
  }

  let state = {
    mode: 'crowd',            // 'crowd' | 'final'
    deck: [],
    current: null,
    previous: null,
    history: [],              // array of { rank, suit }
    round: 0,
    lastOutcome: 'ready',     // 'ready' | 'higher' | 'lower' | 'tie' | 'tie-push'
    guardNotice: null,        // null | 'tie' | 'extreme'
    guardSaves: 0,
    bestPayout: 0,
    // Finalist double-or-nothing fields
    finalPhase: 'guess',      // 'guess' | 'judge' | 'win' | 'cashed' | 'grand' | 'bust'
    finalStreak: 0,           // 0..4 (0=base ×1, 1=×2, 2=×4, 3=×8, 4=×16)
    finalGuess: null,         // null | 'lower' | 'higher'
    finalSecured: 0
  };

  let isFlipping = false;
  let flipTimer = null;
  let toastTimer = null;
  let overlayTimer = null;
  let overlayDelayTimer = null;
  let resetConfirmTimer = null;
  let resetConfirmArmed = false;
  let reviveConfirmTimer = null;
  let reviveConfirmArmed = false;
  let undoSnapshot = null;

  function captureUndoSnapshot() {
    try {
      undoSnapshot = JSON.parse(JSON.stringify(state));
    } catch {
      undoSnapshot = null;
    }
  }

  function undoLastAction() {
    if (isFlipping || !undoSnapshot) return;
    hideOverlay();
    disarmReviveConfirm();
    state = undoSnapshot;
    undoSnapshot = null;
    saveState();
    renderAll();
    showToast(t('undone'), 1800, false);
  }

  function disarmReviveConfirm() {
    clearTimeout(reviveConfirmTimer);
    reviveConfirmArmed = false;
  }

  function pickOpeningCard(deck, avoidExtreme) {
    if (!deck.length) deck.push(...makeDeck());
    const topIdx = deck.length - 1;
    const top = deck[topIdx];
    if (avoidExtreme && (top.rank === 1 || top.rank === 13)) {
      let safeIdx = -1;
      for (let i = topIdx - 1; i >= 0; i--) {
        if (deck[i].rank >= 2 && deck[i].rank <= 12) {
          safeIdx = i;
          break;
        }
      }
      if (safeIdx !== -1) {
        const card = deck.splice(safeIdx, 1)[0];
        return { card, saved: true };
      }
    }
    return { card: deck.pop(), saved: false };
  }

  function initFreshGame(keepStats) {
    const guardSaves = keepStats ? state.guardSaves : 0;
    const bestPayout = keepStats ? state.bestPayout : 0;
    const deck = makeDeck();
    const { card, saved } = pickOpeningCard(deck, prefs.guard);
    state = {
      mode: state.mode === 'final' ? 'final' : 'crowd',
      deck,
      current: card,
      previous: null,
      history: [card],
      round: 0,
      lastOutcome: 'ready',
      guardNotice: saved ? 'extreme' : null,
      guardSaves: guardSaves + (saved ? 1 : 0),
      bestPayout,
      finalPhase: 'guess',
      finalStreak: 0,
      finalGuess: null,
      finalSecured: 0
    };
    saveState();
  }

  function loadState() {
    const parsed = safeParseJson(readStorage(STATE_KEY));
    if (!parsed || typeof parsed !== 'object') {
      initFreshGame(false);
      return;
    }
    const validMode = parsed.mode === 'final' ? 'final' : 'crowd';
    const validDeck = Array.isArray(parsed.deck) ? parsed.deck.filter(isValidCard) : [];
    const validHistory = Array.isArray(parsed.history) ? parsed.history.filter(isValidCard) : [];
    const validCurrent = isValidCard(parsed.current) ? parsed.current : null;
    if (!validCurrent) {
      initFreshGame(false);
      state.mode = validMode;
      saveState();
      return;
    }
    state.mode = validMode;
    state.deck = validDeck.length ? validDeck : makeDeck().filter(c => !(c.rank === validCurrent.rank && c.suit === validCurrent.suit));
    state.current = validCurrent;
    state.previous = isValidCard(parsed.previous) ? parsed.previous : null;
    state.history = validHistory.length ? validHistory.slice(-52) : [validCurrent];
    state.round = Number.isInteger(parsed.round) && parsed.round >= 0 ? parsed.round : 0;
    state.lastOutcome = ['ready', 'higher', 'lower', 'tie', 'tie-push'].includes(parsed.lastOutcome) ? parsed.lastOutcome : 'ready';
    state.guardNotice = ['tie', 'extreme'].includes(parsed.guardNotice) ? parsed.guardNotice : null;
    state.guardSaves = Number.isInteger(parsed.guardSaves) && parsed.guardSaves >= 0 ? parsed.guardSaves : 0;
    state.bestPayout = Number.isInteger(parsed.bestPayout) && parsed.bestPayout >= 0 ? parsed.bestPayout : 0;
    state.finalPhase = ['guess', 'judge', 'win', 'cashed', 'grand', 'bust'].includes(parsed.finalPhase) ? parsed.finalPhase : 'guess';
    state.finalStreak = Number.isInteger(parsed.finalStreak) && parsed.finalStreak >= 0 && parsed.finalStreak <= 4 ? parsed.finalStreak : 0;
    state.finalGuess = ['lower', 'higher'].includes(parsed.finalGuess) ? parsed.finalGuess : null;
    state.finalSecured = Number.isInteger(parsed.finalSecured) && parsed.finalSecured >= 0 ? parsed.finalSecured : 0;
  }

  function saveState() {
    writeStorage(STATE_KEY, JSON.stringify(state));
  }

  // Expose busy guard for site.js manual update check
  window.isStageBusy = () => isFlipping || (state.mode === 'final' && state.finalStreak > 0 && state.finalPhase !== 'cashed' && state.finalPhase !== 'grand' && state.finalPhase !== 'bust');

  // --- Localization ---
  function langCode() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key, vars) {
    const code = langCode();
    const dict = messages[code] || messages.en;
    let str = dict[key] ?? messages.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll('{' + k + '}', String(v));
      }
    }
    return str;
  }

  function formatMoney(n) {
    try { return Number(n).toLocaleString('en-US'); } catch { return String(n); }
  }

  // --- Pure WebAudio Synthesis (zero external audio files, zero keep-alive silence) ---
  let audioCtx = null;

  function ensureAudio() {
    if (!prefs.sound) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playNoiseBurst(ctx, time, duration, freq, q, gainLevel) {
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (frames * 0.32));
    }
    const source = ctx.createBufferSource();
    source.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.setValueAtTime(q, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(time);
    source.stop(time + duration);
  }

  function playTone(ctx, time, freq, endFreq, duration, type, gainLevel) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainLevel, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function soundFlip() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      playNoiseBurst(ctx, now, 0.085, 1900, 1.4, 0.22);
      playTone(ctx, now, 320, 140, 0.07, 'triangle', 0.14);
    } catch {}
  }

  function soundTension() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        playNoiseBurst(ctx, now + i * 0.062, 0.055, 1100 + i * 260, 2.0, 0.09 + i * 0.025);
      }
    } catch {}
  }

  function soundShuffle() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      playNoiseBurst(ctx, now, 0.06, 2200, 1.6, 0.14);
      playNoiseBurst(ctx, now + 0.08, 0.06, 2400, 1.6, 0.14);
    } catch {}
  }

  function soundHeartbeat(level) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const base = 58 + Math.min(4, Math.max(0, level)) * 11;
      playTone(ctx, now, base * 1.45, base, 0.15, 'sine', 0.34);
      playTone(ctx, now + 0.17, base * 1.25, base * 0.9, 0.13, 'sine', 0.24);
    } catch {}
  }

  function soundRevive() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [261.63, 329.63, 392.0, 523.25].forEach((f, idx) => {
        playTone(ctx, now + idx * 0.065, f, f, 0.36, 'triangle', 0.16);
      });
    } catch {}
  }

  function soundCashOut(isGrand) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = isGrand ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [392.0, 523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        playTone(ctx, now + idx * 0.075, f, f, 0.38, 'triangle', 0.16);
      });
    } catch {}
  }

  function soundBust() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      playTone(ctx, now, 196, 130, 0.24, 'sawtooth', 0.1);
      playTone(ctx, now + 0.18, 146, 88, 0.36, 'triangle', 0.18);
    } catch {}
  }

  // --- Toast & Overlay ---
  function hideToast() {
    const node = el('toast');
    node.classList.remove('is-visible');
    el('toastUndoBtn').hidden = true;
    try {
      if (typeof node.hidePopover === 'function' && node.matches(':popover-open')) {
        node.hidePopover();
      }
    } catch {}
  }

  function showToast(msg, ms = 1900, allowUndo = false) {
    const node = el('toast');
    el('toastText').textContent = msg;
    el('toastUndoBtn').hidden = !(allowUndo && undoSnapshot);
    node.classList.add('is-visible');
    try {
      if (typeof node.showPopover === 'function' && !node.matches(':popover-open')) {
        node.showPopover();
      }
    } catch {}
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, allowUndo ? Math.max(ms, 4800) : ms);
  }

  function showOverlay(title, sub, tone, ms = 0) {
    clearTimeout(overlayDelayTimer);
    const box = el('stageOverlay');
    el('overlayTitle').textContent = title;
    el('overlaySub').textContent = sub || '';
    box.className = 'stage-overlay' + (tone ? ' is-' + tone : '');
    box.hidden = false;
    clearTimeout(overlayTimer);
    if (ms > 0) {
      overlayTimer = setTimeout(() => { box.hidden = true; }, ms);
    }
  }

  function hideOverlay() {
    clearTimeout(overlayDelayTimer);
    clearTimeout(overlayTimer);
    el('stageOverlay').hidden = true;
  }

  // --- Pure SVG Playing Card Renderer ---
  function suitPath(suit) {
    switch (suit) {
      case 'hearts':
        return 'M50 86 C20 64 10 46 10 30 C10 16 21 8 33 8 C42 8 47 14 50 21 C53 14 58 8 67 8 C79 8 90 16 90 30 C90 46 80 64 50 86 Z';
      case 'diamonds':
        return 'M50 6 L86 50 L50 94 L14 50 Z';
      case 'spades':
        return 'M50 6 C38 24 12 40 12 58 C12 72 23 80 35 80 C41 80 46 77 48 73 L43 92 L57 92 L52 73 C54 77 59 80 65 80 C77 80 88 72 88 58 C88 40 62 24 50 6 Z';
      case 'clubs':
      default:
        return 'M50 10 C38 10 29 19 29 31 C29 36 31 41 34 44 C22 44 12 53 12 65 C12 77 22 86 33 86 C41 86 46 81 48 76 L43 94 L57 94 L52 76 C54 81 59 86 67 86 C78 86 88 77 88 65 C88 53 78 44 66 44 C69 41 71 36 71 31 C71 19 62 10 50 10 Z';
    }
  }

  function buildCardMarkup(card) {
    const label = rankLabel(card.rank);
    const p = suitPath(card.suit);
    const isCourt = card.rank === 1 || card.rank >= 11;
    const rankSize = label === '10' ? '34' : '40';
    const centerSize = label === '10' ? '82' : '96';
    const frameRing = isCourt
      ? '<rect x="46" y="70" width="108" height="140" rx="12" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.22"></rect>'
      : '';
    return (
      '<svg viewBox="0 0 200 280" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      frameRing +
      '<g transform="translate(14,14)">' +
        '<text x="16" y="28" text-anchor="middle" fill="currentColor" font-family="ui-monospace,Consolas,monospace" font-size="' + rankSize + '" font-weight="800">' + label + '</text>' +
        '<svg x="3" y="40" width="26" height="26" viewBox="0 0 100 100"><path d="' + p + '" fill="currentColor"/></svg>' +
      '</g>' +
      '<g transform="translate(186,266) rotate(180)">' +
        '<text x="16" y="28" text-anchor="middle" fill="currentColor" font-family="ui-monospace,Consolas,monospace" font-size="' + rankSize + '" font-weight="800">' + label + '</text>' +
        '<svg x="3" y="40" width="26" height="26" viewBox="0 0 100 100"><path d="' + p + '" fill="currentColor"/></svg>' +
      '</g>' +
      '<text x="100" y="134" text-anchor="middle" fill="currentColor" font-family="ui-monospace,Consolas,monospace" font-size="' + centerSize + '" font-weight="800" letter-spacing="-2">' + label + '</text>' +
      '<svg x="72" y="158" width="56" height="56" viewBox="0 0 100 100"><path d="' + p + '" fill="currentColor"/></svg>' +
      '</svg>'
    );
  }

  // --- Rendering ---
  function renderCard() {
    const card = state.current;
    const front = el('cardFront');
    front.className = 'playing-card card-face-front' + (RED_SUITS.has(card.suit) ? ' is-red' : '');
    front.innerHTML = buildCardMarkup(card);
    front.setAttribute('aria-label', t('cardAria', {
      rank: rankLabel(card.rank),
      suit: t(SUIT_KEY[card.suit])
    }));
  }

  function renderRuler() {
    const ruler = el('rankRuler');
    ruler.replaceChildren();
    for (let r = 1; r <= 13; r++) {
      const span = document.createElement('span');
      span.textContent = rankLabel(r);
      if (r < state.current.rank) span.className = 'is-lower';
      else if (r > state.current.rank) span.className = 'is-higher';
      else span.className = 'is-now';
      ruler.appendChild(span);
    }
  }

  function renderLadder() {
    const isFinal = state.mode === 'final';
    el('ladderBar').hidden = !isFinal;
    if (!isFinal) return;
    const list = el('ladderList');
    list.replaceChildren();
    MULTIPLIERS.forEach((mult, idx) => {
      const li = document.createElement('li');
      if (state.finalPhase === 'bust' && idx === state.finalStreak + 1) {
        li.className = 'is-bust';
      } else if (idx < state.finalStreak) {
        li.className = 'is-done';
      } else if (idx === state.finalStreak) {
        li.className = state.finalPhase === 'bust' ? 'is-bust' : (state.finalPhase === 'grand' || state.finalPhase === 'cashed' ? 'is-done' : 'is-current');
      } else if (idx === state.finalStreak + 1 && state.finalPhase === 'guess') {
        li.className = 'is-target';
      }
      const multEl = document.createElement('span');
      multEl.className = 'step-mult';
      multEl.textContent = idx === 0 ? t('startStep') : '×' + mult;
      const valEl = document.createElement('span');
      valEl.className = 'step-val';
      valEl.textContent = '$' + formatMoney(prefs.basePrize * mult);
      li.append(multEl, valEl);
      list.appendChild(li);
    });
  }

  function renderHistory() {
    const track = el('historyTrack');
    const count = el('historyCount');
    count.textContent = t('historyCount', { n: state.history.length });
    track.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('span');
      empty.className = 'history-empty';
      empty.textContent = t('historyEmpty');
      track.appendChild(empty);
      return;
    }
    state.history.forEach((card, idx) => {
      const chip = document.createElement('span');
      const classes = ['mini-card'];
      if (RED_SUITS.has(card.suit)) classes.push('is-red');
      if (idx === state.history.length - 1) classes.push('is-latest');
      chip.className = classes.join(' ');
      chip.textContent = rankLabel(card.rank) + SUIT_SYMBOL[card.suit];
      track.appendChild(chip);
    });
    track.scrollLeft = track.scrollWidth;
  }

  function renderStatus() {
    const badge = el('statusBadge');
    const text = el('statusText');
    const compare = el('statusCompare');

    badge.hidden = true;
    badge.className = 'status-badge';
    compare.textContent = '';

    const prev = state.previous;
    const curr = state.current;
    const hasPair = prev && state.lastOutcome !== 'ready';

    if (state.mode === 'final') {
      if (state.finalPhase === 'judge') {
        badge.hidden = false;
        if (state.lastOutcome === 'higher') {
          badge.textContent = t('resultHigher');
          badge.classList.add('is-higher');
        } else if (state.lastOutcome === 'lower') {
          badge.textContent = t('resultLower');
          badge.classList.add('is-lower');
        } else {
          badge.textContent = t('resultTiePush');
          badge.classList.add('is-tie');
        }
        text.textContent = t('judgePrompt');
        if (hasPair) compare.textContent = rankLabel(prev.rank) + ' → ' + rankLabel(curr.rank);
        return;
      }
      if (state.finalPhase === 'win') {
        const curPrize = prefs.basePrize * MULTIPLIERS[state.finalStreak];
        badge.hidden = false;
        badge.textContent = state.lastOutcome === 'higher' ? t('resultHigher') : t('resultLower');
        badge.classList.add(state.lastOutcome === 'higher' ? 'is-higher' : 'is-lower');
        text.textContent = t('winBanner', { amount: formatMoney(curPrize) });
        if (hasPair) compare.textContent = rankLabel(prev.rank) + ' → ' + rankLabel(curr.rank);
        return;
      }
      if (state.finalPhase === 'cashed') {
        badge.hidden = false;
        badge.textContent = t('cashedOutTitle', { m: MULTIPLIERS[state.finalStreak] });
        badge.classList.add('is-tie');
        text.textContent = t('cashedOutSub', { amount: formatMoney(state.finalSecured) });
        return;
      }
      if (state.finalPhase === 'grand') {
        badge.hidden = false;
        badge.textContent = t('grandClearTitle', { m: MULTIPLIERS[4] });
        badge.classList.add('is-tie');
        text.textContent = t('grandClearSub', { amount: formatMoney(state.finalSecured) });
        return;
      }
      if (state.finalPhase === 'bust') {
        badge.hidden = false;
        badge.textContent = state.lastOutcome === 'higher' ? t('resultHigher') : t('resultLower');
        badge.classList.add(state.lastOutcome === 'higher' ? 'is-higher' : 'is-lower');
        text.textContent = t('bustTitle');
        if (hasPair) compare.textContent = rankLabel(prev.rank) + ' → ' + rankLabel(curr.rank);
        return;
      }
      text.textContent = t('resultReadyFinal');
      if (state.guardNotice) {
        badge.hidden = false;
        badge.classList.add('is-guard');
        badge.textContent = state.guardNotice === 'tie' ? t('guardSavedTie') : t('guardSavedExtreme');
      }
      return;
    }

    // Crowd mode status
    if (state.lastOutcome === 'ready') {
      text.textContent = t('resultReady');
      if (state.guardNotice) {
        badge.hidden = false;
        badge.classList.add('is-guard');
        badge.textContent = state.guardNotice === 'tie' ? t('guardSavedTie') : t('guardSavedExtreme');
      }
      return;
    }
    badge.hidden = false;
    if (state.lastOutcome === 'higher') {
      badge.textContent = t('resultHigher');
      badge.classList.add('is-higher');
      text.textContent = t('higher') + ' · ' + t('raiseRight');
    } else if (state.lastOutcome === 'lower') {
      badge.textContent = t('resultLower');
      badge.classList.add('is-lower');
      text.textContent = t('lower') + ' · ' + t('raiseLeft');
    } else {
      badge.textContent = t('resultTie');
      badge.classList.add('is-tie');
      text.textContent = t('resultTiePush');
    }
    if (prev) compare.textContent = rankLabel(prev.rank) + ' → ' + rankLabel(curr.rank);
  }

  function renderControls() {
    const isFinal = state.mode === 'final';
    el('modeCrowdBtn').setAttribute('aria-selected', String(!isFinal));
    el('modeFinalBtn').setAttribute('aria-selected', String(isFinal));

    el('roundChip').textContent = t('roundLabel', { n: state.round + 1 });
    el('deckChip').textContent = t('cardsLeft', { n: state.deck.length });

    const guardChip = el('guardChip');
    guardChip.setAttribute('aria-pressed', String(prefs.guard));
    guardChip.textContent = prefs.guard ? t('guardOn') : t('guardOff');

    // Wings
    const wingLower = el('wingLower');
    const wingHigher = el('wingHigher');
    el('wingLowerSub').textContent = isFinal ? t('guessLower') : t('raiseLeft');
    el('wingHigherSub').textContent = isFinal ? t('guessHigher') : t('raiseRight');

    wingLower.classList.toggle('is-interactive', true);
    wingHigher.classList.toggle('is-interactive', true);
    wingLower.classList.toggle('is-hit', state.lastOutcome === 'lower' && state.finalPhase !== 'guess');
    wingHigher.classList.toggle('is-hit', state.lastOutcome === 'higher' && state.finalPhase !== 'guess');
    wingLower.classList.toggle('is-selected', isFinal && state.finalPhase === 'guess' && state.finalGuess === 'lower');
    wingHigher.classList.toggle('is-selected', isFinal && state.finalPhase === 'guess' && state.finalGuess === 'higher');

    const disableFlip = isFlipping;
    const wingsEnabledInFinal = state.finalPhase === 'guess' || state.finalPhase === 'win';
    wingLower.disabled = disableFlip || (isFinal && !wingsEnabledInFinal);
    wingHigher.disabled = disableFlip || (isFinal && !wingsEnabledInFinal);

    // Action rows
    const showCrowd = !isFinal || state.finalPhase === 'guess';
    el('crowdControls').hidden = !showCrowd;
    el('finalJudgeControls').hidden = !(isFinal && state.finalPhase === 'judge');
    el('finalWinControls').hidden = !(isFinal && state.finalPhase === 'win');
    el('finalEndControls').hidden = !(isFinal && (state.finalPhase === 'cashed' || state.finalPhase === 'grand' || state.finalPhase === 'bust'));
    el('copyResultBtn').hidden = !(isFinal && (state.finalPhase === 'cashed' || state.finalPhase === 'grand'));

    el('flipBtn').disabled = disableFlip;
    el('flipBtnLabel').textContent = isFlipping ? t('flipping') : (isFinal ? t('flipReveal') : t('flipNext'));
    el('reviveBtn').disabled = disableFlip;
    el('reviveBtn').classList.toggle('is-confirm', reviveConfirmArmed);
    el('finalReviveBtn').classList.toggle('is-confirm', reviveConfirmArmed);

    const nextMult = MULTIPLIERS[Math.min(4, state.finalStreak + 1)];
    const curPrize = prefs.basePrize * MULTIPLIERS[state.finalStreak];
    el('judgeWinLabel').textContent = t('judgeWin', { m: nextMult });
    el('cashOutLabel').textContent = t('cashOut') + ' · $' + formatMoney(curPrize);
    el('continueLabel').textContent = t('goDouble', { m: nextMult });

    // Topbar toggles
    el('soundToggle').setAttribute('aria-pressed', String(prefs.sound));
    el('soundIconOn').hidden = !prefs.sound;
    el('soundIconOff').hidden = prefs.sound;
    el('soundToggle').setAttribute('aria-label', prefs.sound ? t('soundOn') : t('soundOff'));

    const isFs = Boolean(document.fullscreenElement);
    el('fsIconEnter').hidden = isFs;
    el('fsIconExit').hidden = !isFs;
    el('fullscreenBtn').setAttribute('aria-label', isFs ? t('exitFullscreen') : t('fullscreen'));

    // Stats & Prefs dialog sync
    el('prefGuard').checked = prefs.guard;
    el('prefBasePrize').value = String(prefs.basePrize);
    el('prefPace').value = prefs.pace;
    el('prefTheme').value = prefs.theme;
    el('statGuardSaves').textContent = String(state.guardSaves);
    el('statBestPayout').textContent = '$' + formatMoney(state.bestPayout);
    el('newGameBtn').textContent = resetConfirmArmed ? t('newGameConfirm') : t('newGame');
    el('newGameBtn').classList.toggle('is-confirm', resetConfirmArmed);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = prefs.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', prefs.theme === 'dark' ? '#111614' : '#f5f3ec');
  }

  function renderAll() {
    applyTheme();
    renderCard();
    renderRuler();
    renderLadder();
    renderStatus();
    renderControls();
    renderHistory();
  }

  function translate() {
    const code = langCode();
    const dict = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = dict.appTitle;

    const langSelect = el('language');
    if (langSelect && langSelect.options.length) {
      langSelect.options[0].textContent = dict.auto;
      langSelect.value = choice || 'auto';
    }
    el('language').setAttribute('aria-label', dict.language);
    el('help').setAttribute('aria-label', dict.help);
    el('close').setAttribute('aria-label', dict.close);
    el('errorDismissBtn').setAttribute('aria-label', dict.close);
    el('shareBtn').setAttribute('aria-label', dict.share);
    el('wingLower').setAttribute('aria-label', dict.lower);
    el('wingHigher').setAttribute('aria-label', dict.higher);

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (dict[key]) node.textContent = dict[key];
    }

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }

    renderAll();
  }

  // --- Core Gameplay Actions ---
  function ensureDeckForDraw() {
    if (state.deck.length >= 2) return;
    const fresh = makeDeck().filter(c => !(c.rank === state.current.rank && c.suit === state.current.suit));
    state.deck = fresh;
    showToast(t('deckReshuffled'));
    soundShuffle();
  }

  function drawNextCard() {
    ensureDeckForDraw();
    const isOpeningFlip = state.mode === 'crowd' ? state.round === 0 : state.finalStreak === 0;
    let guardReason = null;

    let pickIdx = state.deck.length - 1;
    if (prefs.guard) {
      const top = state.deck[pickIdx];
      const badTie = top.rank === state.current.rank;
      const badExtreme = isOpeningFlip && (top.rank === 1 || top.rank === 13);
      if (badTie || badExtreme) {
        const safeIdx = state.deck.findIndex(c => {
          if (c.rank === state.current.rank) return false;
          if (isOpeningFlip && (c.rank === 1 || c.rank === 13)) return false;
          return true;
        });
        if (safeIdx !== -1) {
          pickIdx = safeIdx;
          guardReason = badTie ? 'tie' : 'extreme';
        }
      }
    }

    const next = state.deck.splice(pickIdx, 1)[0];
    return { next, guardReason };
  }

  function performFlip(forcedGuess) {
    if (isFlipping) return;
    if (state.mode === 'final') {
      if (state.finalPhase === 'win' && forcedGuess) {
        // Direct wing click / arrow key from win phase seamlessly continues & guesses
        state.finalPhase = 'guess';
      } else if (state.finalPhase !== 'guess') {
        return;
      }
    }

    disarmReviveConfirm();
    captureUndoSnapshot();
    hideOverlay();
    isFlipping = true;
    state.finalGuess = forcedGuess || null;

    const flipper = el('cardFlipper');
    const paceMs = prefs.pace === 'instant' ? 40 : 300;
    if (prefs.pace === 'drama') {
      flipper.classList.add('is-back', 'is-shaking');
      soundTension();
    } else {
      soundFlip();
    }
    renderControls();

    clearTimeout(flipTimer);
    flipTimer = setTimeout(() => {
      flipper.classList.remove('is-shaking');
      const { next, guardReason } = drawNextCard();
      state.previous = state.current;
      state.current = next;
      state.history.push(next);
      if (state.history.length > 52) state.history = state.history.slice(-52);
      state.round += 1;
      state.guardNotice = guardReason;
      if (guardReason) {
        state.guardSaves += 1;
        soundShuffle();
        showToast(guardReason === 'tie' ? t('guardSavedTie') : t('guardSavedExtreme'));
      } else {
        soundFlip();
      }

      if (next.rank > state.previous.rank) state.lastOutcome = 'higher';
      else if (next.rank < state.previous.rank) state.lastOutcome = 'lower';
      else state.lastOutcome = prefs.guard ? 'tie' : 'tie-push';

      if (state.mode === 'final') {
        if (state.lastOutcome === 'tie' || state.lastOutcome === 'tie-push') {
          state.finalPhase = 'guess';
          state.finalGuess = null;
          showToast(t('resultTiePush'));
        } else if (forcedGuess) {
          const correct = (forcedGuess === state.lastOutcome);
          if (correct) applyFinalWin(820);
          else applyFinalBust(820);
        } else {
          state.finalPhase = 'judge';
        }
      }

      renderCard();
      flipper.classList.remove('is-back');
      isFlipping = false;
      saveState();
      renderAll();
    }, paceMs);
  }

  function applyFinalWin(delayOverlayMs = 0) {
    state.finalStreak = Math.min(4, state.finalStreak + 1);
    state.finalGuess = null;
    if (state.finalStreak >= 4) {
      const prize = prefs.basePrize * MULTIPLIERS[4];
      state.finalPhase = 'grand';
      state.finalSecured = prize;
      if (prize > state.bestPayout) state.bestPayout = prize;
      const revealGrand = () => {
        soundCashOut(true);
        showOverlay(t('grandClearTitle', { m: MULTIPLIERS[4] }), t('grandClearSub', { amount: formatMoney(prize) }), 'gold', 0);
      };
      if (delayOverlayMs > 0) {
        clearTimeout(overlayDelayTimer);
        overlayDelayTimer = setTimeout(revealGrand, delayOverlayMs);
      } else {
        revealGrand();
      }
    } else {
      state.finalPhase = 'win';
      soundHeartbeat(state.finalStreak);
    }
  }

  function applyFinalBust(delayOverlayMs = 0) {
    state.finalPhase = 'bust';
    state.finalGuess = null;
    state.finalSecured = 0;
    const revealBust = () => {
      soundBust();
      showOverlay(t('bustTitle'), t('bustSub'), 'bust', 0);
    };
    if (delayOverlayMs > 0) {
      clearTimeout(overlayDelayTimer);
      overlayDelayTimer = setTimeout(revealBust, delayOverlayMs);
    } else {
      revealBust();
    }
  }

  function cashOutFinal() {
    if (state.mode !== 'final' || state.finalPhase !== 'win' || isFlipping) return;
    const prize = prefs.basePrize * MULTIPLIERS[state.finalStreak];
    state.finalPhase = 'cashed';
    state.finalSecured = prize;
    if (prize > state.bestPayout) state.bestPayout = prize;
    soundCashOut(false);
    showOverlay(t('cashedOutTitle', { m: MULTIPLIERS[state.finalStreak] }), t('cashedOutSub', { amount: formatMoney(prize) }), 'gold', 0);
    saveState();
    renderAll();
  }

  function continueFinal() {
    if (state.mode !== 'final' || state.finalPhase !== 'win' || isFlipping) return;
    hideOverlay();
    state.finalPhase = 'guess';
    state.lastOutcome = 'ready';
    state.guardNotice = null;
    soundHeartbeat(state.finalStreak + 1);
    saveState();
    renderAll();
  }

  function nextChallenger() {
    if (isFlipping) return;
    hideOverlay();
    ensureDeckForDraw();
    const { card, saved } = pickOpeningCard(state.deck, prefs.guard);
    state.previous = null;
    state.current = card;
    state.history.push(card);
    if (state.history.length > 52) state.history = state.history.slice(-52);
    state.lastOutcome = 'ready';
    state.guardNotice = saved ? 'extreme' : null;
    if (saved) state.guardSaves += 1;
    state.finalPhase = 'guess';
    state.finalStreak = 0;
    state.finalGuess = null;
    state.finalSecured = 0;
    soundFlip();
    saveState();
    renderAll();
  }

  function requestReviveAll(returnToCrowd = false) {
    if (isFlipping) return;
    const hasProgress = state.history.length > 1 || state.round > 0 || state.finalStreak > 0;
    if (hasProgress && !reviveConfirmArmed) {
      reviveConfirmArmed = true;
      renderControls();
      showToast(t('reviveConfirm'), 2500, false);
      clearTimeout(reviveConfirmTimer);
      reviveConfirmTimer = setTimeout(() => {
        reviveConfirmArmed = false;
        renderControls();
      }, 2500);
      return;
    }
    disarmReviveConfirm();
    reviveAll(returnToCrowd);
  }

  function reviveAll(returnToCrowd = false) {
    if (isFlipping) return;
    captureUndoSnapshot();
    soundRevive();
    ensureDeckForDraw();
    const { card, saved } = pickOpeningCard(state.deck, prefs.guard);
    if (returnToCrowd) state.mode = 'crowd';
    state.previous = null;
    state.current = card;
    state.history = [card];
    state.round = 0;
    state.lastOutcome = 'ready';
    state.guardNotice = saved ? 'extreme' : null;
    if (saved) state.guardSaves += 1;
    state.finalPhase = 'guess';
    state.finalStreak = 0;
    state.finalGuess = null;
    state.finalSecured = 0;
    saveState();
    renderAll();
    showOverlay(t('reviveBanner'), t('reviveSub'), '', 1400);
    showToast(t('reviveBanner'), 4800, true);
  }

  function copyWinRecap() {
    if (state.mode !== 'final' || (state.finalPhase !== 'cashed' && state.finalPhase !== 'grand')) return;
    const shareUrl = location.protocol === 'file:' ? 'https://peterkuo.github.io/high-low-stage/' : location.href.split('#')[0];
    const mult = '×' + MULTIPLIERS[state.finalPhase === 'grand' ? 4 : state.finalStreak];
    const recap = t('winRecap', {
      title: t('appTitle'),
      mult,
      amount: formatMoney(state.finalSecured),
      url: shareUrl
    });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(recap)
          .then(() => showToast(t('resultCopied')))
          .catch(() => showShareFallback(recap));
        return;
      } catch {
        showShareFallback(recap);
        return;
      }
    }
    showShareFallback(recap);
  }

  function switchMode(newMode) {
    if (isFlipping || state.mode === newMode) return;
    hideOverlay();
    state.mode = newMode;
    state.lastOutcome = 'ready';
    state.guardNotice = null;
    state.finalPhase = 'guess';
    state.finalStreak = 0;
    state.finalGuess = null;
    state.finalSecured = 0;
    if (newMode === 'final' && prefs.guard && (state.current.rank === 1 || state.current.rank === 13)) {
      ensureDeckForDraw();
      const { card, saved } = pickOpeningCard(state.deck, true);
      state.current = card;
      state.history.push(card);
      if (state.history.length > 52) state.history = state.history.slice(-52);
      if (saved) state.guardSaves += 1;
    }
    soundFlip();
    saveState();
    renderAll();
  }

  // --- Fullscreen & Share ---
  function setupFullscreen() {
    const btn = el('fullscreenBtn');
    const canFs = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    btn.hidden = !canFs;
    if (!canFs) return;
    btn.addEventListener('click', () => {
      if (document.fullscreenElement) {
        const p = document.exitFullscreen();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } else {
        const p = document.documentElement.requestFullscreen();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', () => renderControls());
  }

  function toggleFullscreenByKey() {
    if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return;
    if (document.fullscreenElement) {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      const p = document.documentElement.requestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function showShareFallback(url) {
    el('shareFallbackInput').value = url;
    el('shareFallbackBar').hidden = false;
    el('shareFallbackInput').focus();
    el('shareFallbackInput').select();
  }

  function shareApp() {
    const shareUrl = location.protocol === 'file:' ? 'https://peterkuo.github.io/high-low-stage/' : location.href.split('#')[0];
    if (navigator.share) {
      navigator.share({ title: t('appTitle'), url: shareUrl }).catch(err => {
        if (err && err.name === 'AbortError') return;
        fallbackCopy(shareUrl);
      });
      return;
    }
    fallbackCopy(shareUrl);
  }

  function fallbackCopy(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(url)
          .then(() => showToast(t('shareCopied')))
          .catch(() => showShareFallback(url));
        return;
      } catch {
        showShareFallback(url);
        return;
      }
    }
    showShareFallback(url);
  }

  // --- Wire Events ---
  function wireEvents() {
    el('modeCrowdBtn').addEventListener('click', () => switchMode('crowd'));
    el('modeFinalBtn').addEventListener('click', () => switchMode('final'));

    el('guardChip').addEventListener('click', () => {
      prefs.guard = !prefs.guard;
      savePrefs();
      renderControls();
      showToast(prefs.guard ? t('guardOn') : t('guardOff'));
    });

    el('wingLower').addEventListener('click', () => {
      if (state.mode === 'final') performFlip('lower');
      else performFlip(null);
    });

    el('wingHigher').addEventListener('click', () => {
      if (state.mode === 'final') performFlip('higher');
      else performFlip(null);
    });

    el('flipBtn').addEventListener('click', () => performFlip(null));
    el('reviveBtn').addEventListener('click', () => requestReviveAll(false));
    el('finalReviveBtn').addEventListener('click', () => requestReviveAll(true));
    el('copyResultBtn').addEventListener('click', copyWinRecap);
    el('toastUndoBtn').addEventListener('click', undoLastAction);

    el('judgeWinBtn').addEventListener('click', () => {
      if (state.mode !== 'final' || state.finalPhase !== 'judge') return;
      applyFinalWin(0);
      saveState();
      renderAll();
    });
    el('judgeBustBtn').addEventListener('click', () => {
      if (state.mode !== 'final' || state.finalPhase !== 'judge') return;
      applyFinalBust(0);
      saveState();
      renderAll();
    });

    el('cashOutBtn').addEventListener('click', cashOutFinal);
    el('continueBtn').addEventListener('click', continueFinal);
    el('nextChallengerBtn').addEventListener('click', nextChallenger);

    el('soundToggle').addEventListener('click', () => {
      prefs.sound = !prefs.sound;
      savePrefs();
      renderControls();
      if (prefs.sound) soundFlip();
      showToast(prefs.sound ? t('soundOn') : t('soundOff'));
    });

    el('shareBtn').addEventListener('click', shareApp);
    el('shareFallbackClose').addEventListener('click', () => { el('shareFallbackBar').hidden = true; });
    el('help').addEventListener('click', () => { helpDialog.showModal(); });

    el('prefGuard').addEventListener('change', e => {
      prefs.guard = Boolean(e.target.checked);
      savePrefs();
      renderControls();
    });
    el('prefBasePrize').addEventListener('change', e => {
      const val = Number(e.target.value);
      if (BASE_PRIZES.includes(val)) {
        prefs.basePrize = val;
        savePrefs();
        renderAll();
      }
    });
    el('prefPace').addEventListener('change', e => {
      prefs.pace = e.target.value === 'instant' ? 'instant' : 'drama';
      savePrefs();
    });
    el('prefTheme').addEventListener('change', e => {
      prefs.theme = e.target.value === 'dark' ? 'dark' : 'light';
      savePrefs();
      applyTheme();
    });
    el('testSoundBtn').addEventListener('click', () => {
      const prev = prefs.sound;
      prefs.sound = true;
      soundRevive();
      prefs.sound = prev;
    });

    el('newGameBtn').addEventListener('click', () => {
      if (!resetConfirmArmed) {
        resetConfirmArmed = true;
        renderControls();
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          resetConfirmArmed = false;
          renderControls();
        }, 3500);
        return;
      }
      clearTimeout(resetConfirmTimer);
      resetConfirmArmed = false;
      captureUndoSnapshot();
      hideOverlay();
      initFreshGame(true);
      soundShuffle();
      renderAll();
      if (helpDialog.open) helpDialog.close();
      showToast(t('newGameDone'), 4800, true);
    });

    el('stageOverlay').addEventListener('click', hideOverlay);

    // Language select
    const langSelect = el('language');
    langSelect.add(new Option('', 'auto'));
    for (const [code, entry] of Object.entries(messages)) {
      langSelect.add(new Option(entry.name, code));
    }
    langSelect.addEventListener('change', () => {
      choice = matchLanguage(langSelect.value);
      if (choice) writeStorage(LANG_KEY, choice);
      else removeStorage(LANG_KEY);
      if (location.protocol !== 'file:') {
        const url = new URL(location.href);
        url.searchParams.delete('lang');
        history.replaceState(null, '', url);
      }
      translate();
    });
    window.addEventListener('languagechange', () => { if (!choice) translate(); });

    // Error banner controls
    el('errorReloadBtn').addEventListener('click', () => location.replace(location.href));
    el('errorResetBtn').addEventListener('click', () => {
      removeStorage(PREFS_KEY);
      removeStorage(STATE_KEY);
      location.replace(location.href);
    });
    el('errorDismissBtn').addEventListener('click', () => { el('errorBanner').hidden = true; });

    // Stage keyboard shortcuts (supports presenter clickers!)
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const tag = (event.target && event.target.tagName) ? event.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (helpDialog.open) return;

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === '?' || (key === '/' && event.shiftKey)) {
        event.preventDefault();
        helpDialog.showModal();
        return;
      }
      if (lower === 'f') {
        event.preventDefault();
        toggleFullscreenByKey();
        return;
      }
      if (lower === 'm') {
        event.preventDefault();
        prefs.sound = !prefs.sound;
        savePrefs();
        renderControls();
        showToast(prefs.sound ? t('soundOn') : t('soundOff'));
        return;
      }
      if (lower === 'b') {
        event.preventDefault();
        requestReviveAll(state.mode === 'final' && (state.finalPhase === 'cashed' || state.finalPhase === 'grand' || state.finalPhase === 'bust'));
        return;
      }
      if (lower === 'z' || key === 'Backspace') {
        if (undoSnapshot) {
          event.preventDefault();
          undoLastAction();
        }
        return;
      }
      if (lower === 'c' && state.mode === 'final' && state.finalPhase === 'win') {
        event.preventDefault();
        cashOutFinal();
        return;
      }

      if (state.mode === 'final') {
        if (state.finalPhase === 'judge') {
          if (key === 'ArrowRight' || key === '1' || lower === 'y') {
            event.preventDefault();
            applyFinalWin(0);
            saveState();
            renderAll();
            return;
          }
          if (key === 'ArrowLeft' || key === '2' || lower === 'n') {
            event.preventDefault();
            applyFinalBust(0);
            saveState();
            renderAll();
            return;
          }
        }
        if (state.finalPhase === 'guess' || state.finalPhase === 'win') {
          if (key === 'ArrowLeft' || lower === 'l') {
            event.preventDefault();
            performFlip('lower');
            return;
          }
          if (key === 'ArrowRight' || lower === 'h') {
            event.preventDefault();
            performFlip('higher');
            return;
          }
        }
        if (key === ' ' || key === 'Enter' || key === 'PageDown') {
          event.preventDefault();
          if (state.finalPhase === 'guess') performFlip(null);
          else if (state.finalPhase === 'win') continueFinal();
          else if (state.finalPhase === 'cashed' || state.finalPhase === 'grand' || state.finalPhase === 'bust') nextChallenger();
        }
        return;
      }

      // Crowd elimination mode: presenter clicker & spacebar flip smoothly
      if (key === ' ' || key === 'ArrowRight' || key === 'PageDown' || key === 'Enter') {
        event.preventDefault();
        performFlip(null);
      }
    });

    window.addEventListener('error', () => {
      el('errorBanner').hidden = false;
    });
    window.addEventListener('unhandledrejection', () => {
      el('errorBanner').hidden = false;
    });
  }

  // --- Boot ---
  loadPrefs();
  loadState();
  setupFullscreen();
  wireEvents();
  translate();
})();
