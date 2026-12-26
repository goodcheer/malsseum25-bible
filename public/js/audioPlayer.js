/**
 * Audio Engine:
 * 1. Web Speech API TTS for Scripture narration (Korean & English)
 * 2. Sing-Along Acoustic Grand Piano Accompaniment Engine (Web Audio API):
 *    - Designed specifically so congregants can clearly hear and sing along with the vocal melody (Soprano).
 *    - Separates the vocal melody (bright, expressive singing piano on a dedicated Melody Bus)
 *      from the supporting harmony (warm, soft Alto/Tenor/Bass on a dedicated Accompaniment Bus)
 *      so lower chords never mask or duck the melody line.
 *    - Supports 4 sing-along accompaniment modes:
 *      - 'melodyLead' (default): 멜로디 강조 (따라부르기) — clear singing lead + soft warm support
 *      - 'melodyOnly': 주선율만 (음정 익히기) — pure single-line vocal melody with zero harmony clutter
 *      - 'chord': 4성부 반주 + 멜로디 — fuller hymn accompaniment with melody still clearly leading
 *      - 'arpeggio': 아르페지오 + 멜로디 — singing melody over gentle broken-chord left-hand accompaniment
 */

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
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
    this._scheduledTimers = [];
    this._progressInterval = null;
    this._activeNodes = new Set();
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

    if (this._audioCtx.state === 'suspended') {
      this._audioCtx.resume();
    }
    return this._audioCtx;
  }

  /**
   * Synthesizes a single acoustic grand piano key strike.
   * Melody notes get a bright, clear singing voice; accompaniment notes stay warm and crisp without smearing.
   */
  _triggerGrandPianoNote(ctx, midi, startTime, durationSec, velocity = 0.65, isMelody = false) {
    const freq = midiToFreq(midi);
    const vel = Math.max(0.08, Math.min(1.0, velocity));
    // Melody sustains expressively so singers can hold pitch; accompaniment releases cleanly before the next chord
    const sustainTail = isMelody
      ? Math.min(2.6, Math.max(0.55, durationSec * 1.22))
      : Math.min(1.6, Math.max(0.32, durationSec * 1.04));
    const stopTime = startTime + sustainTail + 0.10;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCutoff = isMelody
      ? Math.min(9200, freq * (6.5 + vel * 4.5))
      : Math.min(3000, freq * (2.6 + vel * 1.8));
    const sustainCutoff = isMelody
      ? Math.min(4200, freq * 3.4)
      : Math.min(1400, freq * 1.6);
    filter.frequency.setValueAtTime(peakCutoff, startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(220, sustainCutoff),
      startTime + Math.min(0.45, sustainTail * 0.55)
    );
    filter.Q.setValueAtTime(isMelody ? 1.0 : 0.7, startTime);

    let outputNode = filter;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      // Keep melody dead-center for clear singing focus; spread harmony gently L/R
      const pan = isMelody
        ? 0.0
        : Math.max(-0.45, Math.min(0.45, ((midi - 58) / 26) * 0.38));
      panner.pan.setValueAtTime(pan, startTime);
      filter.connect(panner);
      outputNode = panner;
    }

    outputNode.connect(isMelody ? this._melodyBus : this._accompBus);
    if (isMelody) {
      outputNode.connect(this._wetBus);
    }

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
      osc.frequency.setValueAtTime(partialFreq * (p.n === 2 ? 1.0003 : 1), startTime);

      const peakGain = vel * p.gain * voiceGainScale;
      const decayTime = Math.max(0.16, sustainTail * p.decayMult);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(peakGain, startTime + (isMelody ? 0.006 : 0.012));
      g.gain.exponentialRampToValueAtTime(
        peakGain * (isMelody ? 0.52 : 0.34),
        startTime + Math.min(0.18, decayTime * 0.38)
      );
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime);

      osc.connect(g);
      g.connect(filter);
      osc.start(startTime);
      osc.stop(stopTime);

      this._activeNodes.add(osc);
      osc.onended = () => this._activeNodes.delete(osc);
    }

    // Crisp felt-hammer attack transient (slightly more articulate on melody)
    if (this._noiseBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = this._noiseBuffer;
      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.setValueAtTime(Math.min(3800, freq * (isMelody ? 3.2 : 2.2)), startTime);
      hFilter.Q.setValueAtTime(1.4, startTime);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(vel * (isMelody ? 0.11 : 0.05), startTime);
      hGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.024);

      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(filter);
      hammer.start(startTime);
      hammer.stop(startTime + 0.028);
    }
  }

  /**
   * Plays a sing-along piano accompaniment from an abcjs visualObj (with live transpose, tempo, style, and progress callbacks).
   */
  playHymnFromAbc(hymnId, visualObj, options = {}) {
    const {
      tempoScale = 1.0,
      transpose = 0,
      style = 'melodyLead', // 'melodyLead' | 'melodyOnly' | 'chord' | 'arpeggio'
      baseBpm = 86,
      onStateChange = null,
      onProgress = null
    } = options;

    if (this.playingHymnId === hymnId) {
      this.stopHymn();
      if (onStateChange) onStateChange(null);
      return false;
    }
    this.stopHymn();

    const ctx = this._ensureAudioContext();
    if (!ctx || !visualObj || typeof visualObj.setUpAudio !== 'function') {
      return false;
    }

    const audioSeq = visualObj.setUpAudio({ midiTranspose: transpose });
    const plan = buildPianoPlaybackPlan(audioSeq.tracks || [], { tempoScale, style, baseBpm });
    if (plan.events.length === 0) return false;

    const totalSec = plan.totalSec;
    const originTime = ctx.currentTime + 0.08;

    this.playingHymnId = hymnId;
    if (onStateChange) onStateChange(hymnId);

    for (const ev of plan.events) {
      this._triggerGrandPianoNote(
        ctx,
        ev.pitch,
        originTime + ev.startSec,
        ev.durSec,
        ev.vel,
        ev.role === 'melody'
      );
    }

    if (onProgress) {
      onProgress(0, totalSec);
      this._progressInterval = setInterval(() => {
        if (this.playingHymnId !== hymnId) return;
        const elapsed = Math.max(0, ctx.currentTime - originTime);
        onProgress(Math.min(elapsed, totalSec), totalSec);
      }, 120);
    }

    const endTimer = setTimeout(() => {
      if (this.playingHymnId === hymnId) {
        this.stopHymn();
        if (onProgress) onProgress(0, totalSec);
        if (onStateChange) onStateChange(null);
      }
    }, Math.round((totalSec + 0.8) * 1000));
    this._scheduledTimers.push(endTimer);

    return true;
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
    const ctx = this._ensureAudioContext();
    if (!ctx) return false;

    this.playingHymnId = hymn.number;
    if (onStateChange) onStateChange(hymn.number);

    const freqs = hymn.notes || [262, 330, 392, 523];
    const beatSec = 60 / (hymn.tempo || 86);
    const start0 = ctx.currentTime + 0.06;

    freqs.forEach((f, idx) => {
      const midi = Math.round(69 + 12 * Math.log2(f / 440));
      this._triggerGrandPianoNote(ctx, midi, start0 + idx * beatSec, beatSec * 0.95, 0.95, true);
      this._triggerGrandPianoNote(ctx, midi - 12, start0 + idx * beatSec + 0.01, beatSec * 0.90, 0.30, false);
    });

    const endTimer = setTimeout(() => {
      if (this.playingHymnId === hymn.number) {
        this.stopHymn();
        if (onStateChange) onStateChange(null);
      }
    }, Math.round((freqs.length * beatSec + 0.8) * 1000));
    this._scheduledTimers.push(endTimer);
    return true;
  }

  stopHymn() {
    this.playingHymnId = null;
    for (const t of this._scheduledTimers) clearTimeout(t);
    this._scheduledTimers = [];
    if (this._progressInterval) {
      clearInterval(this._progressInterval);
      this._progressInterval = null;
    }
    for (const node of this._activeNodes) {
      try {
        node.stop();
      } catch {
        // already stopped
      }
    }
    this._activeNodes.clear();
  }
}
