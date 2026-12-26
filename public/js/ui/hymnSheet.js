/**
 * Hymn Sheet Music Renderer, Playback Sync & Click-to-Seek Controller
 */

import abcjs from 'abcjs';
import { resolveClickedNoteTiming } from '../audioPlayer.js';
import { esc, icon } from './dom.js';

let currentHymnVisualObj = null;
let noteElemByKey = new Map();
let noteElemByStart = new Map();
let activeHighlightedEls = [];

const formatSec = (s) => {
  const total = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

function indexVisualObjNoteElements(visualObj) {
  noteElemByKey = new Map();
  noteElemByStart = new Map();
  if (!visualObj?.lines) return;
  const push = (map, key, els) => {
    if (!els?.length) return;
    if (!map.has(key)) map.set(key, []);
    const bucket = map.get(key);
    for (const el of els) if (el && !bucket.includes(el)) bucket.push(el);
  };
  for (const line of visualObj.lines) {
    for (const staff of line.staff || []) {
      for (const voice of staff.voices || []) {
        for (const item of voice || []) {
          if (item?.el_type !== 'note' || typeof item.startChar !== 'number') continue;
          const els = item.abselem?.elemset || [];
          push(noteElemByKey, `${item.startChar}:${typeof item.endChar === 'number' ? item.endChar : ''}`, els);
          push(noteElemByStart, item.startChar, els);
        }
      }
    }
  }
}

function applySheetNoteHighlight(activeSpans = []) {
  for (const el of activeHighlightedEls) {
    try { el.classList.remove('abcjs-note-playing'); } catch { /* ignore */ }
  }
  activeHighlightedEls = [];
  if (!Array.isArray(activeSpans) || !activeSpans.length) return;

  const sheetEl = document.getElementById('hymn-sheet-canvas');
  if (sheetEl) {
    sheetEl.querySelectorAll('.abcjs-note_selected').forEach((n) => n.classList.remove('abcjs-note_selected'));
  }
  for (const sp of activeSpans) {
    const els = noteElemByKey.get(sp.key) || noteElemByStart.get(sp.startChar) || [];
    for (const el of els) {
      try {
        el.classList.add('abcjs-note-playing');
        activeHighlightedEls.push(el);
      } catch { /* ignore */ }
    }
  }
}

export function mountHymnSheet(ctx, { builtIn, playId, scoreData }) {
  const { state, audio } = ctx;

  const syncPianoButtonUi = (playingId) => {
    const active = playingId !== null && playingId === playId;
    const btn = document.getElementById('btn-play-hymn');
    if (btn) {
      btn.className = `btn btn-sm ${active ? 'active' : 'btn-primary'}`;
      btn.innerHTML = `${icon(active ? 'stop' : 'play', 13)} ${active ? '정지' : '재생'}`;
    }
    if (!active) {
      applySheetNoteHighlight([]);
      const fill = document.getElementById('piano-progress-fill');
      const timeEl = document.getElementById('piano-time-text');
      if (fill) fill.style.width = '0%';
      if (timeEl) timeEl.textContent = '0:00 / 0:00';
    }
  };

  const startHymnPlayback = (startOffsetSec = 0, forcePlay = false) => {
    const onStateChange = (id) => { state.playingHymnNumber = id; syncPianoButtonUi(id); };
    const onProgress = (elapsed, total) => {
      const fill = document.getElementById('piano-progress-fill');
      const timeEl = document.getElementById('piano-time-text');
      if (fill) fill.style.width = total > 0 ? `${Math.min(100, (elapsed / total) * 100)}%` : '0%';
      if (timeEl) timeEl.textContent = `${formatSec(elapsed)} / ${formatSec(total)}`;
    };
    if (!forcePlay && (audio.playingHymnId === playId || state.playingHymnNumber === playId)) {
      audio.stopHymn();
      onStateChange(null);
      return;
    }
    if (!currentHymnVisualObj && scoreData?.abc) {
      try { currentHymnVisualObj = abcjs.parseOnly(scoreData.abc)?.[0] || null; } catch { currentHymnVisualObj = null; }
    }
    if (currentHymnVisualObj) {
      audio.playHymnFromAbc(playId, currentHymnVisualObj, {
        tempoScale: state.hymnTempoScale,
        transpose: state.hymnTranspose,
        style: state.hymnPianoStyle,
        baseBpm: state.customAbcHymn ? 86 : builtIn?.tempo || 86,
        startOffsetSec,
        forcePlay,
        onStateChange,
        onProgress,
        onHighlightKeys: applySheetNoteHighlight
      });
    } else if (builtIn) {
      audio.playHymn(builtIn, onStateChange);
    }
  };

  currentHymnVisualObj = null;
  if (scoreData?.abc) {
    const sheetEl = document.getElementById('hymn-sheet-canvas');
    try {
      if (sheetEl) {
        const rendered = abcjs.renderAbc(sheetEl, scoreData.abc, {
          responsive: 'resize',
          visualTranspose: state.hymnTranspose,
          staffwidth: 680,
          paddingtop: 8,
          paddingbottom: 10,
          paddingleft: 6,
          paddingright: 6,
          add_classes: true,
          clickListener: (abcelem) => {
            if (!abcelem || abcelem.el_type !== 'note' || !currentHymnVisualObj) return;
            const info = resolveClickedNoteTiming(currentHymnVisualObj, abcelem, {
              tempoScale: state.hymnTempoScale,
              transpose: state.hymnTranspose,
              baseBpm: state.customAbcHymn ? 86 : builtIn?.tempo || 86
            });
            if (!info) return;
            const selBar = document.getElementById('piano-selection-bar');
            const isActive = audio.playingHymnId === playId || state.playingHymnNumber === playId;
            if (isActive) {
              startHymnPlayback(info.startSec, true);
              if (selBar) selBar.innerHTML = `<span>${esc(formatSec(info.startSec))} · ${esc(info.label)}</span>`;
            } else {
              audio.playPreviewNotes(info.pitches, { melodyOnly: state.hymnPianoStyle === 'melodyOnly' });
              if (selBar) {
                selBar.innerHTML = `<span>${esc(info.label)} · ${esc(formatSec(info.startSec))}</span><button type="button" class="btn btn-sm btn-primary" id="btn-play-from-note">${icon('play', 12)} 여기부터</button>`;
                const fromBtn = document.getElementById('btn-play-from-note');
                if (fromBtn) fromBtn.onclick = () => {
                  startHymnPlayback(info.startSec, true);
                  selBar.innerHTML = `<span>${esc(formatSec(info.startSec))} · ${esc(info.label)}</span>`;
                };
              }
            }
          }
        });
        currentHymnVisualObj = rendered?.[0] || null;
        indexVisualObjNoteElements(currentHymnVisualObj);
      } else {
        currentHymnVisualObj = abcjs.parseOnly(scoreData.abc)?.[0] || null;
      }
    } catch (err) {
      if (sheetEl) sheetEl.innerHTML = `<div style="padding:12px;font-size:13px;color:var(--danger);">${esc(err.message)}</div>`;
    }
  }

  const playBtn = document.getElementById('btn-play-hymn');
  if (playBtn) playBtn.onclick = () => startHymnPlayback(0, false);
}
