/**
 * Korean & English Fuzzy Search Engine for 말씀25
 * Supports:
 * 1. Exact & space-insensitive matching
 * 2. Korean Chosung (초성) search (e.g. "ㅇㅎㅂㅇ" -> "요한복음", "ㅊㄷㅇㅂ" -> "추도예배")
 * 3. Hangul Jamo decomposition + Damerau-Levenshtein edit-distance typo tolerance
 *    (e.g. "요한복응" -> "요한복음", "여화와" -> "여호와", "사량" -> "사랑", "할레루야" -> "할렐루야")
 * 4. Multi-token non-contiguous search (e.g. "하나님 세상 사량" -> John 3:16)
 * 5. Weighted Title + Body scoring with match highlighting & explanation badges
 */

const CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

const JUNGSUNG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
];

const JONGSUNG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ',
  'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ',
  'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

const COMPOUND_VOWELS = {
  'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ',
  'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ'
};

const COMPOUND_FINALS = {
  'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ',
  'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'
};

const CHOSUNG_SET = new Set(CHOSUNG);

export function isHangulSyllable(code) {
  return code >= 0xac00 && code <= 0xd7a3;
}

export function isChosungOnly(str) {
  const cleaned = str.replace(/\s+/g, '');
  if (!cleaned) return false;
  for (const ch of cleaned) {
    if (!CHOSUNG_SET.has(ch)) return false;
  }
  return true;
}

/**
 * Decomposes Korean text into flat Jamo characters (preserving ASCII lowercase).
 */
export function toJamo(text) {
  if (!text) return '';
  let out = '';
  const lower = text.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    const code = lower.charCodeAt(i);
    if (isHangulSyllable(code)) {
      const idx = code - 0xac00;
      const cho = Math.floor(idx / 588);
      const jung = Math.floor((idx % 588) / 28);
      const jong = idx % 28;
      out += CHOSUNG[cho];
      const v = JUNGSUNG[jung];
      out += COMPOUND_VOWELS[v] || v;
      if (jong > 0) {
        const f = JONGSUNG[jong];
        out += COMPOUND_FINALS[f] || f;
      }
    } else {
      out += lower[i];
    }
  }
  return out;
}

/**
 * Extracts Chosung initials from Korean text.
 */
export function extractChosung(text) {
  if (!text) return '';
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (isHangulSyllable(code)) {
      out += CHOSUNG[Math.floor((code - 0xac00) / 588)];
    } else if (!/\s/.test(text[i])) {
      out += text[i].toLowerCase();
    }
  }
  return out;
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance with early-exit threshold.
 */
export function editDistance(a, b, maxDist = Infinity) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev2 = new Array(n + 1).fill(0);
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, prev2[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev2;
    prev2 = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

/**
 * Computes best fuzzy similarity (0..1) of a single token against a target string,
 * also returning the matched word/span for highlighting.
 */
export function scoreTokenAgainstText(rawToken, rawText) {
  if (!rawToken || !rawText) return { score: 0, reason: null, matchedTerm: null };

  const token = rawToken.trim().toLowerCase();
  const textLower = rawText.toLowerCase();
  if (!token) return { score: 0, reason: null, matchedTerm: null };

  // 1. Exact substring match
  const exactIdx = textLower.indexOf(token);
  if (exactIdx !== -1) {
    const isBoundary = exactIdx === 0 || /[\s,.:;()[\]"'·-]/.test(textLower[exactIdx - 1]);
    return {
      score: isBoundary ? 1.0 : 0.96,
      reason: '정확 일치',
      matchedTerm: rawText.slice(exactIdx, exactIdx + token.length)
    };
  }

  // 2. Chosung-only query match (e.g., "ㅇㅎㅂㅇ" -> "요한복음")
  if (isChosungOnly(token)) {
    const cleanToken = token.replace(/\s+/g, '');
    const choText = extractChosung(rawText);
    const choIdx = choText.indexOf(cleanToken);
    if (choIdx !== -1) {
      // Find corresponding original characters (ignoring spaces)
      const nonSpaceChars = [];
      for (let i = 0; i < rawText.length; i++) {
        if (!/\s/.test(rawText[i])) nonSpaceChars.push(i);
      }
      const startOrig = nonSpaceChars[choIdx] ?? 0;
      const endOrig = (nonSpaceChars[choIdx + cleanToken.length - 1] ?? startOrig) + 1;
      return {
        score: 0.91,
        reason: '초성 일치',
        matchedTerm: rawText.slice(startOrig, endOrig)
      };
    }
  }

  // 3. Space-stripped substring match
  const compactToken = token.replace(/\s+/g, '');
  const compactText = textLower.replace(/\s+/g, '');
  if (compactToken.length >= 2 && compactText.includes(compactToken)) {
    return {
      score: 0.9,
      reason: '띄어쓰기 무시 일치',
      matchedTerm: rawToken
    };
  }

  // 4. Jamo substring match (great for partial Korean typing like "여호ㅇ" -> "여호와")
  const tokenJamo = toJamo(compactToken);
  const words = rawText.split(/[\s,.:;!?()[\]"'·\-/]+/).filter(Boolean);

  if (tokenJamo.length >= 2) {
    for (const w of words) {
      const wJamo = toJamo(w);
      if (wJamo.includes(tokenJamo)) {
        return {
          score: 0.87,
          reason: '자모 부분 일치',
          matchedTerm: w
        };
      }
    }
  }

  // 5. Fuzzy Jamo Edit Distance against individual words AND sliding word bigrams / character n-grams
  const maxAllowed = tokenJamo.length <= 3 ? 1 : Math.min(3, Math.floor(tokenJamo.length * 0.42));
  let bestScore = 0;
  let bestWord = null;

  // Build candidate windows: single words + 2-word joined chunks + character windows for long words
  const candidates = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    candidates.push(w);
    // Also check prefix/sub-slices of Korean words (handles Korean particles like "사랑하사", "여호와께서")
    if (w.length > compactToken.length && compactToken.length >= 2) {
      const targetLen = compactToken.length;
      for (let start = 0; start <= w.length - targetLen; start++) {
        candidates.push(w.slice(start, start + targetLen));
        if (start + targetLen + 1 <= w.length) {
          candidates.push(w.slice(start, start + targetLen + 1));
        }
      }
    }
    if (i + 1 < words.length && compactToken.length >= 4) {
      candidates.push(w + words[i + 1]);
    }
  }

  for (const cand of candidates) {
    const candJamo = toJamo(cand);
    if (!candJamo) continue;
    const dist = editDistance(tokenJamo, candJamo, maxAllowed);
    if (dist <= maxAllowed) {
      const denom = Math.max(tokenJamo.length, candJamo.length, 1);
      const sim = 1 - dist / denom;
      // Scale fuzzy score cleanly into 0.50..0.85 so exact/chosung always rank above typos
      const scaled = 0.48 + sim * 0.37;
      if (scaled > bestScore && sim >= 0.58) {
        bestScore = scaled;
        bestWord = cand;
      }
    }
  }

  if (bestScore > 0) {
    return {
      score: bestScore,
      reason: '유사(오타 보정)',
      matchedTerm: bestWord
    };
  }

  return { score: 0, reason: null, matchedTerm: null };
}

/**
 * Searches a list of structured items ({ id, type, title, subtitle, body, tags, ... })
 * with Korean/English fuzzy search across both title and body.
 */
export function fuzzySearchItems(items, query, options = {}) {
  const { category = 'all', limit = 60, minScore = 0.45 } = options;
  const trimmed = (query || '').trim();
  if (!trimmed) return [];

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const results = [];

  for (const item of items) {
    if (category !== 'all' && item.type !== category) continue;

    const titleText = [item.title || '', item.subtitle || '', ...(item.tags || [])].join(' ');
    const bodyText = item.body || '';

    // Whole-query check first for strong phrase boost
    const fullTitleRes = scoreTokenAgainstText(trimmed, titleText);
    const fullBodyRes = scoreTokenAgainstText(trimmed, bodyText);

    // Token-by-token check (handles multi-word non-contiguous queries like "하나님 세상 사량")
    let tokenScoreSum = 0;
    let matchedTokens = 0;
    let titleHit = false;
    let bodyHit = false;
    const matchedTerms = new Set();
    const reasons = new Set();

    for (const tk of tokens) {
      const tRes = scoreTokenAgainstText(tk, titleText);
      const bRes = scoreTokenAgainstText(tk, bodyText);

      // Weight title matches slightly higher than body matches
      const weightedTitle = tRes.score * 1.12;
      const weightedBody = bRes.score * 0.98;

      if (tRes.score >= minScore) {
        titleHit = true;
        if (tRes.matchedTerm) matchedTerms.add(tRes.matchedTerm);
        if (tRes.reason) reasons.add(tRes.reason);
      }
      if (bRes.score >= minScore) {
        bodyHit = true;
        if (bRes.matchedTerm) matchedTerms.add(bRes.matchedTerm);
        if (bRes.reason) reasons.add(bRes.reason);
      }

      const bestTk = Math.max(weightedTitle, weightedBody);
      if (bestTk >= minScore) {
        matchedTokens++;
        tokenScoreSum += Math.min(1.08, bestTk);
      }
    }

    if (fullTitleRes.score >= minScore) {
      titleHit = true;
      if (fullTitleRes.matchedTerm) matchedTerms.add(fullTitleRes.matchedTerm);
      if (fullTitleRes.reason) reasons.add(fullTitleRes.reason);
    }
    if (fullBodyRes.score >= minScore) {
      bodyHit = true;
      if (fullBodyRes.matchedTerm) matchedTerms.add(fullBodyRes.matchedTerm);
      if (fullBodyRes.reason) reasons.add(fullBodyRes.reason);
    }

    // Require at least half of tokens (or full phrase) to match
    const tokenCoverage = tokens.length > 0 ? matchedTokens / tokens.length : 0;
    const phraseBest = Math.max(fullTitleRes.score * 1.12, fullBodyRes.score);

    if (phraseBest < minScore && tokenCoverage < 0.6) continue;

    const avgTokenScore = tokens.length > 0 ? tokenScoreSum / tokens.length : 0;
    let finalScore = Math.max(phraseBest, avgTokenScore * (0.75 + 0.25 * tokenCoverage));
    if (titleHit && bodyHit) finalScore += 0.06;
    finalScore = Math.min(1.0, finalScore);

    if (finalScore < minScore) continue;

    let matchField = titleHit && bodyHit ? '제목+본문' : titleHit ? '제목' : '본문';
    let matchReason = Array.from(reasons)[0] || '유사 일치';
    if (tokens.length > 1 && matchedTokens === tokens.length && phraseBest < 0.9) {
      matchReason = reasons.has('유사(오타 보정)') ? '다중어+오타 보정' : '다중 키워드 일치';
    }

    results.push({
      item,
      score: Number(finalScore.toFixed(3)),
      percent: Math.round(finalScore * 100),
      matchField,
      matchReason,
      matchedTerms: Array.from(matchedTerms)
    });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

/**
 * Escapes HTML and highlights matched terms cleanly with <mark>.
 */
export function highlightText(text, matchedTerms = []) {
  if (!text) return '';
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const unique = [...new Set(matchedTerms.filter((t) => t && t.length >= 1))]
    .sort((a, b) => b.length - a.length)
    .slice(0, 8);

  if (unique.length === 0) return escaped;

  const pattern = unique
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  try {
    const regex = new RegExp(`(${pattern})`, 'gi');
    return escaped.replace(regex, '<mark class="fuzzy-mark">$1</mark>');
  } catch {
    return escaped;
  }
}
