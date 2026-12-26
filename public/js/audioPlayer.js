/**
 * Audio Engine:
 * 1. Web Speech API TTS for Scripture narration (Korean & English)
 * 2. Sing-Along Acoustic Grand Piano Accompaniment Engine (Web Audio API):
 *    - Designed specifically so congregants can clearly hear and sing along with the vocal melody (Soprano).
 *    - Uses a Look-Ahead Window Scheduler (scheduling only ~1.5s ahead at a time) and isolated per-session
 *      GainNode buses so Play -> Stop -> Play works instantaneously and reliably on every browser/device
 *      without AudioNode exhaustion, dangling oscillators, or click artifacts.
 *    - Separates the vocal melody (bright singing piano on Melody Bus) from warm soft harmony (Accompaniment Bus).
 *    - Supports 4 sing-along accompaniment modes:
 *      - 'melodyLead' (default): 멜로디 강조 (따라부르기)
 *      - 'melodyOnly': 주선율만 (음정 익히기)
 *      - 'chord': 4성부 반주 + 멜로디
 *      - 'arpeggio': 아르페지오 + 멜로디
 */

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const NOTE_EN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTE_KO = ['도', '도#', '레', '미b', '미', '파', '파#', '솔', '라b', '라', '시b', '시'];

export function midiToNoteLabel(midi) {
  if (typeof midi !== 'number' || !Number.isFinite(midi)) return '';
  const m = Math.round(midi);
  const idx = ((m % 12) + 12) % 12;
  const oct = Math.floor(m / 12) - 1;
  return `${NOTE_KO[idx]}${oct} (${NOTE_EN[idx]}${oct})`;
}

/**
 * Resolves a clicked abcjs note element (`abcelem`) into exact playback offset (seconds)
 * and transposed MIDI pitches for pitch preview or seek-to-note playback.
 */
export function resolveClickedNoteTiming(visualObj, abcelem, options = {}) {
  if (!visualObj || !abcelem || typeof visualObj.setUpAudio !== 'function') return null;
  const { tempoScale = 1.0, transpose = 0, baseBpm = 86 } = options;
  const bpm = Math.max(48, Math.min(150, (baseBpm || 86) * tempoScale));
  const secPerWholeNote = (60 / bpm) * 4;

  const audioSeq = visualObj.setUpAudio({ midiTranspose: transpose });
  const tracks = audioSeq.tracks || [];
  const targetStart = abcelem.startChar;
  const targetEnd = abcelem.endChar;

  const matched = [];
  for (const track of tracks) {
    for (const ev of track) {
      if (ev.cmd !== 'note' || typeof ev.pitch !== 'number') continue;
      if (
        typeof targetStart === 'number' &&
        ev.startChar === targetStart &&
        (typeof targetEnd !== 'number' || ev.endChar === targetEnd)
      ) {
        matched.push(ev);
      }
    }
  }

  // Fallback 1: Tied continuation note (endTie) shares the audio event of its preceding tied origin note
  if (
    matched.length === 0 &&
    typeof targetStart === 'number' &&
    Array.isArray(abcelem.pitches) &&
    abcelem.pitches.some((p) => p?.endTie)
  ) {
    let bestPrevChar = -1;
    let bestEvents = [];
    for (const track of tracks) {
      for (const ev of track) {
        if (ev.cmd !== 'note' || typeof ev.pitch !== 'number' || typeof ev.startChar !== 'number') continue;
        if (ev.startChar < targetStart) {
          if (ev.startChar > bestPrevChar) {
            bestPrevChar = ev.startChar;
            bestEvents = [ev];
          } else if (ev.startChar === bestPrevChar) {
            bestEvents.push(ev);
          }
        }
      }
    }
    matched.push(...bestEvents);
  }

  // Fallback 2: abcelem.midiPitches if startChar lookup had no direct match
  if (matched.length === 0 && Array.isArray(abcelem.midiPitches) && abcelem.midiPitches.length > 0) {
    for (const mp of abcelem.midiPitches) {
      if (typeof mp?.pitch === 'number') {
        matched.push({
          pitch: mp.pitch + transpose,
          start: typeof mp.start === 'number' ? mp.start : 0
        });
      }
    }
  }

  if (matched.length === 0) return null;

  const pitches = [...new Set(matched.map((e) => e.pitch))].sort((a, b) => a - b);
  const startWhole = Math.min(...matched.map((e) => (typeof e.start === 'number' ? e.start : 0)));
  const startSec = Math.max(0, startWhole * secPerWholeNote);
  const melodyMidi = pitches[pitches.length - 1];
  return {
    startSec,
    pitches,
    melodyMidi,
    label: midiToNoteLabel(melodyMidi)
  };
}

/**
 * Generates a short stereo impulse response for subtle warm sanctuary piano reverb.
 */
function createPianoReverbIR(ctx, durationSec = 1.25, decay = 3.1) {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      data[i] = (i > 0 ? data[i - 1] * 0.45 + white * 0.55 : white) * env * 0.30;
    }
  }
  return impulse;
}

/**
 * Pure, testable planner that converts abcjs audio tracks into Melody-First piano events.
 * Always identifies the highest pitch in Treble (track 0) as the vocal Soprano melody.
 */
export function buildPianoPlaybackPlan(tracks, options = {}) {
  const {
    tempoScale = 1.0,
    style = 'melodyLead', // 'melodyLead' | 'melodyOnly' | 'chord' | 'arpeggio'
    baseBpm = 86
  } = options;

  const bpm = Math.max(48, Math.min(150, (baseBpm || 86) * tempoScale));
  // abcjs start/duration units are in whole notes (1.0 = 4 quarter-note beats)
  const secPerWholeNote = (60 / bpm) * 4;

  const rawEvents = [];
  (tracks || []).forEach((track, trackIdx) => {
    for (const ev of track) {
      if (ev.cmd === 'note' && typeof ev.pitch === 'number') {
        rawEvents.push({
          trackIdx,
          pitch: ev.pitch,
          startSec: ev.start * secPerWholeNote,
          durSec: Math.max(0.18, ev.duration * secPerWholeNote),
          volume: Math.max(0.65, Math.min(1.0, (ev.volume || 96) / 127)),
          startChar: ev.startChar,
          endChar: ev.endChar
        });
      }
    }
  });

  if (rawEvents.length === 0) return { events: [], totalSec: 0, bpm };

  // Group simultaneous notes per track to isolate Soprano (highest treble note) vs Alto/Tenor/Bass
  const byStartKey = new Map();
  for (const ev of rawEvents) {
    const bucket = Math.round(ev.startSec * 100);
    const key = `${ev.trackIdx}:${bucket}`;
    if (!byStartKey.has(key)) byStartKey.set(key, []);
    byStartKey.get(key).push(ev);
  }

  // Balance profiles: melody ALWAYS strikes first (offset 0) and clearly leads every harmony voice
  const profiles = {
    melodyLead: { melody: 1.0, alto: 0.22, tenor: 0.22, bass: 0.34, accompLag: 0.010 },
    melodyOnly: { melody: 1.0, alto: 0, tenor: 0, bass: 0, accompLag: 0 },
    chord: { melody: 0.98, alto: 0.34, tenor: 0.32, bass: 0.44, accompLag: 0.008 },
    arpeggio: { melody: 1.0, alto: 0.20, tenor: 0.24, bass: 0.36, accompLag: 0.012 }
  };
  const prof = profiles[style] || profiles.melodyLead;

  const playEvents = [];
  for (const [, group] of byStartKey.entries()) {
    group.sort((a, b) => a.pitch - b.pitch);
    const trackIdx = group[0].trackIdx;
    const topIdx = group.length - 1;

    group.forEach((ev, idx) => {
      if (trackIdx === 0) {
        const isMelody = idx === topIdx;
        if (isMelody) {
          playEvents.push({
            ...ev,
            role: 'melody',
            bus: 'melody',
            startSec: ev.startSec,
            vel: prof.melody
          });
        } else if (prof.alto > 0) {
          playEvents.push({
            ...ev,
            role: 'alto',
            bus: 'accompaniment',
            startSec: ev.startSec + prof.accompLag,
            vel: prof.alto
          });
        }
      } else {
        // Bass staff: lowest note is Bass, upper note(s) are Tenor
        const isBass = idx === 0;
        const voiceVel = isBass ? prof.bass : prof.tenor;
        if (voiceVel <= 0) return;

        let offset = prof.accompLag;
        if (style === 'arpeggio') {
          offset = prof.accompLag + idx * Math.min(0.13, ev.durSec * 0.26);
          if (isBass && ev.durSec >= 0.72) {
            playEvents.push({
              ...ev,
              role: 'tenor',
              bus: 'accompaniment',
              pitch: ev.pitch + 7,
              startSec: ev.startSec + ev.durSec * 0.5,
              durSec: ev.durSec * 0.48,
              vel: prof.tenor * 0.8
            });
          }
        } else if (!isBass) {
          offset = prof.accompLag + 0.004;
        }

        playEvents.push({
          ...ev,
          role: isBass ? 'bass' : 'tenor',
          bus: 'accompaniment',
          startSec: ev.startSec + offset,
          vel: voiceVel
        });
      }
    });
  }

  playEvents.sort((a, b) => a.startSec - b.startSec);
  const totalSec = Math.max(...playEvents.map((e) => e.startSec + e.durSec), 1);
  return { events: playEvents, totalSec, bpm };
}

export class AudioEngine {
  constructor() {
    this.speaking = false;
    this.playingHymnId = null;
    this._audioCtx = null;
    this._masterGain = null;
    this._melodyBus = null;
    this._accompBus = null;
    this._wetBus = null;
    this._noiseBuffer = null;

    // Isolated per-playback session state for instant, leak-free Stop & Restart
    this._playToken = 0;
    this._session = null;
    this._schedulerInterval = null;
    this._progressInterval = null;
    this._scheduledTimers = [];
  }

  /* ==================== SCRIPTURE TTS ==================== */
  speakScripture(verses, lang = 'ko', rate = 1.0, onVerseChange = null, onEnd = null) {
    this.stopSpeech();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onEnd) onEnd('이 브라우저는 음성 낭독(TTS)을 지원하지 않습니다.');
      return false;
    }

    this.speaking = true;
    let idx = 0;

    const speakNext = () => {
      if (!this.speaking || idx >= verses.length) {
        this.speaking = false;
        if (onVerseChange) onVerseChange(null);
        if (onEnd) onEnd();
        return;
      }
      const v = verses[idx];
      if (onVerseChange) onVerseChange(v.v);
      const text = lang === 'en' ? `Verse ${v.v}. ${v.en}` : `${v.v}절. ${v.ko}`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'en' ? 'en-US' : 'ko-KR';
      utter.rate = rate;
      utter.onend = () => {
        idx++;
        speakNext();
      };
      utter.onerror = () => {
        this.speaking = false;
        if (onVerseChange) onVerseChange(null);
        if (onEnd) onEnd();
      };
      window.speechSynthesis.speak(utter);
    };

    speakNext();
    return true;
  }

  stopSpeech() {
    this.speaking = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /* ==================== SING-ALONG GRAND PIANO ENGINE ==================== */
  _ensureAudioContext() {
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return null;

    if (this._audioCtx && this._audioCtx.state === 'closed') {
      this._audioCtx = null;
    }

    if (!this._audioCtx) {
      const ctx = new AudioCtx();

      // Gentle master limiter (high threshold so chords NEVER pump/duck the melody)
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-5, ctx.currentTime);
      limiter.knee.setValueAtTime(12, ctx.currentTime);
      limiter.ratio.setValueAtTime(2.5, ctx.currentTime);
      limiter.attack.setValueAtTime(0.003, ctx.currentTime);
      limiter.release.setValueAtTime(0.14, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.92, ctx.currentTime);

      // Dedicated Melody Bus: crisp, forward vocal-guide piano
      const melodyBus = ctx.createGain();
      melodyBus.gain.setValueAtTime(1.15, ctx.currentTime);

      // Dedicated Accompaniment Bus: warm, gently rolled-off supporting piano
      const accompBus = ctx.createGain();
      accompBus.gain.setValueAtTime(0.72, ctx.currentTime);

      const accompWarmth = ctx.createBiquadFilter();
      accompWarmth.type = 'lowpass';
      accompWarmth.frequency.setValueAtTime(1650, ctx.currentTime);
      accompWarmth.Q.setValueAtTime(0.7, ctx.currentTime);

      const wetBus = ctx.createGain();
      wetBus.gain.setValueAtTime(0.18, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = createPianoReverbIR(ctx);

      melodyBus.connect(limiter);
      accompBus.connect(accompWarmth);
      accompWarmth.connect(limiter);
      wetBus.connect(convolver);
      convolver.connect(limiter);
      limiter.connect(master);
      master.connect(ctx.destination);

      // Short felt-hammer noise buffer (28ms)
      const noiseLen = Math.floor(ctx.sampleRate * 0.028);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.22));
      }

      this._audioCtx = ctx;
      this._masterGain = master;
      this._melodyBus = melodyBus;
      this._accompBus = accompBus;
      this._wetBus = wetBus;
      this._noiseBuffer = noiseBuf;
    }

    return this._audioCtx;
  }

  _createSession(ctx) {
    const melodyGate = ctx.createGain();
    melodyGate.gain.setValueAtTime(1.0, ctx.currentTime);
    melodyGate.connect(this._melodyBus);
    melodyGate.connect(this._wetBus);

    const accompGate = ctx.createGain();
    accompGate.gain.setValueAtTime(1.0, ctx.currentTime);
    accompGate.connect(this._accompBus);

    return {
      ctx,
      melodyGate,
      accompGate,
      sources: new Set(),
      closed: false
    };
  }

  _disposeSession(session) {
    if (!session || session.closed) return;
    session.closed = true;
    const { ctx, melodyGate, accompGate, sources } = session;
    const now = ctx ? ctx.currentTime : 0;

    // 1. Immediately fade out session gates in 12ms and disconnect to guarantee instant, click-free silence
    for (const gate of [melodyGate, accompGate]) {
      try {
        gate.gain.cancelScheduledValues(now);
        gate.gain.setValueAtTime(gate.gain.value, now);
        gate.gain.linearRampToValueAtTime(0.0001, now + 0.012);
      } catch {
        // ignore
      }
    }

    // 2. Stop all active scheduled oscillators & hammer buffer sources shortly after fade-out
    const stopAndDisconnect = () => {
      for (const src of sources) {
        try {
          src.stop();
        } catch {
          // already stopped or not started
        }
        try {
          src.disconnect();
        } catch {
          // ignore
        }
      }
      sources.clear();
      for (const gate of [melodyGate, accompGate]) {
        try {
          gate.disconnect();
        } catch {
          // ignore
        }
      }
    };
    setTimeout(stopAndDisconnect, 25);
  }

  /**
   * Synthesizes a single acoustic grand piano key strike inside an isolated playback session.
   */
  _triggerGrandPianoNote(session, midi, startTime, durationSec, velocity = 0.65, isMelody = false) {
    if (!session || session.closed) return;
    const ctx = session.ctx;
    const now = ctx.currentTime;
    const safeStart = Math.max(now + 0.002, startTime);
    const freq = midiToFreq(midi);
    const vel = Math.max(0.08, Math.min(1.0, velocity));

    const sustainTail = isMelody
      ? Math.min(2.6, Math.max(0.55, durationSec * 1.22))
      : Math.min(1.6, Math.max(0.32, durationSec * 1.04));
    const stopTime = safeStart + sustainTail + 0.10;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCutoff = isMelody
      ? Math.min(9200, freq * (6.5 + vel * 4.5))
      : Math.min(3000, freq * (2.6 + vel * 1.8));
    const sustainCutoff = isMelody
      ? Math.min(4200, freq * 3.4)
      : Math.min(1400, freq * 1.6);
    filter.frequency.setValueAtTime(peakCutoff, safeStart);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(220, sustainCutoff),
      safeStart + Math.min(0.45, sustainTail * 0.55)
    );
    filter.Q.setValueAtTime(isMelody ? 1.0 : 0.7, safeStart);

    let outputNode = filter;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = isMelody
        ? 0.0
        : Math.max(-0.45, Math.min(0.45, ((midi - 58) / 26) * 0.38));
      panner.pan.setValueAtTime(pan, safeStart);
      filter.connect(panner);
      outputNode = panner;
    }

    outputNode.connect(isMelody ? session.melodyGate : session.accompGate);

    const B = 0.00025;
    const partials = isMelody
      ? [
          { n: 1, gain: 0.62, decayMult: 1.0, type: 'triangle' },
          { n: 2, gain: 0.34, decayMult: 0.80, type: 'sine' },
          { n: 3, gain: 0.18, decayMult: 0.58, type: 'sine' },
          { n: 4, gain: 0.09, decayMult: 0.40, type: 'sine' },
          { n: 5, gain: 0.045, decayMult: 0.26, type: 'sine' }
        ]
      : [
          { n: 1, gain: 0.58, decayMult: 1.0, type: 'sine' },
          { n: 2, gain: 0.22, decayMult: 0.62, type: 'sine' },
          { n: 3, gain: 0.08, decayMult: 0.40, type: 'sine' }
        ];

    const voiceGainScale = isMelody ? 0.44 : 0.28;
    for (const p of partials) {
      const partialFreq = p.n * freq * Math.sqrt(1 + B * p.n * p.n);
      if (partialFreq > ctx.sampleRate * 0.45) continue;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(partialFreq * (p.n === 2 ? 1.0003 : 1), safeStart);

      const peakGain = vel * p.gain * voiceGainScale;
      const decayTime = Math.max(0.16, sustainTail * p.decayMult);
      g.gain.setValueAtTime(0.0001, safeStart);
      g.gain.linearRampToValueAtTime(peakGain, safeStart + (isMelody ? 0.006 : 0.012));
      g.gain.exponentialRampToValueAtTime(
        peakGain * (isMelody ? 0.52 : 0.34),
        safeStart + Math.min(0.18, decayTime * 0.38)
      );
      g.gain.exponentialRampToValueAtTime(0.0001, safeStart + decayTime);

      osc.connect(g);
      g.connect(filter);
      osc.start(safeStart);
      osc.stop(stopTime);

      session.sources.add(osc);
      osc.onended = () => {
        session.sources.delete(osc);
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
    }

    // Crisp felt-hammer attack transient (tracked in session.sources so Stop cleans it up too)
    if (this._noiseBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = this._noiseBuffer;
      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.setValueAtTime(Math.min(3800, freq * (isMelody ? 3.2 : 2.2)), safeStart);
      hFilter.Q.setValueAtTime(1.4, safeStart);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(vel * (isMelody ? 0.11 : 0.05), safeStart);
      hGain.gain.exponentialRampToValueAtTime(0.0001, safeStart + 0.024);

      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(filter);
      hammer.start(safeStart);
      hammer.stop(safeStart + 0.028);

      session.sources.add(hammer);
      hammer.onended = () => {
        session.sources.delete(hammer);
        try {
          hammer.disconnect();
          hFilter.disconnect();
          hGain.disconnect();
        } catch {
          // ignore
        }
      };
    }
  }

  /**
   * Plays a brief grand piano pitch preview for a clicked note/chord on the sheet music.
   */
  playPreviewNotes(pitches, options = {}) {
    const { melodyOnly = false } = options;
    const clean = (pitches || [])
      .filter((p) => typeof p === 'number' && Number.isFinite(p))
      .sort((a, b) => a - b);
    if (clean.length === 0) return false;

    const ctx = this._ensureAudioContext();
    if (!ctx) return false;

    const fire = () => {
      if (this._previewSession) {
        this._disposeSession(this._previewSession);
        this._previewSession = null;
      }
      const session = this._createSession(ctx);
      this._previewSession = session;
      const t0 = ctx.currentTime + 0.015;
      const topIdx = clean.length - 1;

      clean.forEach((midi, idx) => {
        const isMelody = idx === topIdx;
        if (melodyOnly && !isMelody) return;
        this._triggerGrandPianoNote(
          session,
          midi,
          isMelody ? t0 : t0 + 0.01,
          0.95,
          isMelody ? 0.98 : 0.26,
          isMelody
        );
      });

      setTimeout(() => {
        if (this._previewSession === session) {
          this._disposeSession(session);
          this._previewSession = null;
        }
      }, 1700);
    };

    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().then(fire).catch(() => {});
    } else {
      fire();
    }
    return true;
  }

  /**
   * Starts a look-ahead playback session for a sorted list of piano events (optionally from startOffsetSec).
   */
  _startScheduledPlan(
    hymnId,
    events,
    totalSec,
    { onStateChange = null, onProgress = null, onHighlightKeys = null, startOffsetSec = 0 } = {}
  ) {
    const ctx = this._ensureAudioContext();
    if (!ctx || !events || events.length === 0) return false;

    const offsetSec = Math.max(0, Math.min(Number(startOffsetSec) || 0, Math.max(0, totalSec - 0.15)));
    const shiftedEvents = offsetSec > 0
      ? events
          .filter((e) => e.startSec >= offsetSec - 0.02)
          .map((e) => ({ ...e, startSec: Math.max(0, e.startSec - offsetSec) }))
      : events;
    if (shiftedEvents.length === 0) return false;
    const remainingSec = Math.max(0.5, totalSec - offsetSec);

    // Pre-build highlight spans using original song timestamps (seconds)
    const highlightSpans = events
      .filter((e) => typeof e.startChar === 'number')
      .map((e) => ({
        start: e.startSec,
        end: e.startSec + Math.max(0.14, e.durSec),
        key: `${e.startChar}:${typeof e.endChar === 'number' ? e.endChar : ''}`,
        startChar: e.startChar
      }));

    const token = ++this._playToken;
    this.playingHymnId = hymnId;
    this._onHighlightClear = onHighlightKeys ? () => onHighlightKeys([]) : null;
    if (onStateChange) onStateChange(hymnId);

    const begin = () => {
      if (this._playToken !== token || this.playingHymnId !== hymnId) return;

      const session = this._createSession(ctx);
      this._session = session;

      const originTime = ctx.currentTime + 0.06;
      const lookAheadSec = 1.6;
      let nextIdx = 0;
      let lastHighlightSig = '';

      const pumpSchedule = () => {
        if (this._playToken !== token || session.closed) return;
        const baseHorizon = ctx.currentTime + lookAheadSec;
        const firstNoteHorizon =
          nextIdx === 0 && shiftedEvents.length > 0
            ? originTime + shiftedEvents[0].startSec + 0.05
            : baseHorizon;
        const horizon = Math.max(baseHorizon, firstNoteHorizon);
        while (nextIdx < shiftedEvents.length) {
          const ev = shiftedEvents[nextIdx];
          const absStart = originTime + ev.startSec;
          if (absStart > horizon) break;
          this._triggerGrandPianoNote(
            session,
            ev.pitch,
            absStart,
            ev.durSec,
            ev.vel,
            ev.role === 'melody'
          );
          nextIdx++;
        }
        if (nextIdx >= shiftedEvents.length && this._schedulerInterval) {
          clearInterval(this._schedulerInterval);
          this._schedulerInterval = null;
        }
      };

      const emitSync = (songSec) => {
        if (onProgress) onProgress(Math.min(songSec, totalSec), totalSec);
        if (onHighlightKeys && highlightSpans.length > 0) {
          const active = [];
          const seen = new Set();
          for (const sp of highlightSpans) {
            if (songSec >= sp.start - 0.03 && songSec < sp.end) {
              if (!seen.has(sp.key)) {
                seen.add(sp.key);
                active.push(sp);
              }
            }
          }
          const sig = active.map((a) => a.key).join('|');
          if (sig !== lastHighlightSig) {
            lastHighlightSig = sig;
            onHighlightKeys(active);
          }
        }
      };

      // Schedule initial 1.6s window immediately, then refill every 150ms
      pumpSchedule();
      if (nextIdx < shiftedEvents.length) {
        this._schedulerInterval = setInterval(pumpSchedule, 150);
      }

      if (onProgress || onHighlightKeys) {
        emitSync(offsetSec);
        this._progressInterval = setInterval(() => {
          if (this._playToken !== token || this.playingHymnId !== hymnId) return;
          const songSec = offsetSec + Math.max(0, ctx.currentTime - originTime);
          emitSync(songSec);
        }, 50);
      }

      const endTimer = setTimeout(() => {
        if (this._playToken === token && this.playingHymnId === hymnId) {
          this.stopHymn();
          if (onProgress) onProgress(0, totalSec);
          if (onStateChange) onStateChange(null);
        }
      }, Math.round((remainingSec + 0.7) * 1000));
      this._scheduledTimers.push(endTimer);
    };

    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx
        .resume()
        .then(begin)
        .catch(() => {
          if (this._playToken === token) {
            this.stopHymn();
            if (onStateChange) onStateChange(null);
          }
        });
    } else {
      begin();
    }

    return true;
  }

  /**
   * Plays a sing-along piano accompaniment from an abcjs visualObj (with live transpose, tempo, style, seek offset, note highlight sync, and progress callbacks).
   */
  playHymnFromAbc(hymnId, visualObj, options = {}) {
    const {
      tempoScale = 1.0,
      transpose = 0,
      style = 'melodyLead', // 'melodyLead' | 'melodyOnly' | 'chord' | 'arpeggio'
      baseBpm = 86,
      startOffsetSec = 0,
      forcePlay = false,
      onStateChange = null,
      onProgress = null,
      onHighlightKeys = null
    } = options;

    if (!forcePlay && this.playingHymnId === hymnId) {
      this.stopHymn();
      if (onProgress) onProgress(0, 0);
      if (onStateChange) onStateChange(null);
      return false;
    }
    this.stopHymn();

    if (!visualObj || typeof visualObj.setUpAudio !== 'function') {
      return false;
    }

    const audioSeq = visualObj.setUpAudio({ midiTranspose: transpose });
    const plan = buildPianoPlaybackPlan(audioSeq.tracks || [], { tempoScale, style, baseBpm });
    if (plan.events.length === 0) return false;

    return this._startScheduledPlan(hymnId, plan.events, plan.totalSec, {
      onStateChange,
      onProgress,
      onHighlightKeys,
      startOffsetSec
    });
  }

  /**
   * Fallback single-line piano playback if no ABC visualObj is available.
   */
  playHymn(hymn, onStateChange = null) {
    if (this.playingHymnId === hymn.number) {
      this.stopHymn();
      if (onStateChange) onStateChange(null);
      return false;
    }
    this.stopHymn();

    const freqs = hymn.notes || [262, 330, 392, 523];
    const beatSec = 60 / (hymn.tempo || 86);
    const events = [];
    freqs.forEach((f, idx) => {
      const midi = Math.round(69 + 12 * Math.log2(f / 440));
      events.push({
        pitch: midi,
        startSec: idx * beatSec,
        durSec: beatSec * 0.95,
        vel: 0.95,
        role: 'melody',
        bus: 'melody'
      });
      events.push({
        pitch: midi - 12,
        startSec: idx * beatSec + 0.01,
        durSec: beatSec * 0.90,
        vel: 0.30,
        role: 'bass',
        bus: 'accompaniment'
      });
    });

    const totalSec = Math.max(freqs.length * beatSec, 1);
    return this._startScheduledPlan(hymn.number, events, totalSec, { onStateChange });
  }

  stopHymn() {
    this._playToken++;
    this.playingHymnId = null;
    for (const t of this._scheduledTimers) clearTimeout(t);
    this._scheduledTimers = [];
    if (this._schedulerInterval) {
      clearInterval(this._schedulerInterval);
      this._schedulerInterval = null;
    }
    if (this._progressInterval) {
      clearInterval(this._progressInterval);
      this._progressInterval = null;
    }
    if (this._onHighlightClear) {
      try {
        this._onHighlightClear();
      } catch {
        // ignore
      }
      this._onHighlightClear = null;
    }
    if (this._session) {
      this._disposeSession(this._session);
      this._session = null;
    }
  }
}
