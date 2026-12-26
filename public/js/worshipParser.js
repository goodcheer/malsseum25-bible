/**
 * Korean Worship Order Parser & Mandatory 대한예수교장로회(합동) Denomination Verifier
 * Converts live-fetched HTML pages, RSS feeds, JSON payloads, or pasted church bulletin text
 * into structured interactive 예배순서지 objects ONLY if verified as issued by
 * 대한예수교장로회(합동) (GAPCK) affiliated churches.
 */

import { BIBLE_BOOKS, STANDARD_TEXTS } from './data.js';

export const HAPDONG_DENOMINATION = '대한예수교장로회(합동)';

/**
 * Verified official domains of 대한예수교장로회(합동) General Assembly & affiliated churches.
 */
export const VERIFIED_HAPDONG_DOMAINS = Object.freeze({
  'gapck.org': '대한예수교장로회(합동) 총회',
  'woorichurch.org': '분당우리교회 (대한예수교장로회 합동)',
  'sarang.org': '사랑의교회 (대한예수교장로회 합동)',
  'sooyoungro.org': '수영로교회 (대한예수교장로회 합동)',
  'saeeden.kr': '새에덴교회 (대한예수교장로회 합동)',
  'saeden.or.kr': '새에덴교회 (대한예수교장로회 합동)',
  'choonghyun.or.kr': '충현교회 (대한예수교장로회 합동)',
  'yullin.org': '열린교회 (대한예수교장로회 합동)',
  'wangsung.or.kr': '왕성교회 (대한예수교장로회 합동)',
  'daegudongshin.org': '대구동신교회 (대한예수교장로회 합동)',
  'banyawol.or.kr': '반야월교회 (대한예수교장로회 합동)',
  'seohyun.or.kr': '서현교회 (대한예수교장로회 합동)',
  'chongshin.ac.kr': '총신대학교 (대한예수교장로회 합동)'
});

const VERIFIED_HAPDONG_CHURCH_NAMES = [
  '분당우리교회',
  '사랑의교회',
  '수영로교회',
  '새에덴교회',
  '충현교회',
  '열린교회',
  '왕성교회',
  '대구동신교회',
  '반야월교회',
  '서현교회'
];

const OTHER_DENOMINATION_RULES = [
  { name: '대한예수교장로회(통합)', pattern: /대한예수교장로회\s*[\(\[]?\s*통합\s*[\)\]]?|예장\s*[\(\[]?\s*통합\s*[\)\]]?|pck\.or\.kr/i },
  { name: '대한예수교장로회(고신)', pattern: /대한예수교장로회\s*[\(\[]?\s*고신\s*[\)\]]?|예장\s*[\(\[]?\s*고신\s*[\)\]]?|kosin\.org/i },
  { name: '대한예수교장로회(백석)', pattern: /대한예수교장로회\s*[\(\[]?\s*백석\s*[\)\]]?|예장\s*[\(\[]?\s*백석\s*[\)\]]?|pgak\.net/i },
  { name: '대한예수교장로회(합신)', pattern: /대한예수교장로회\s*[\(\[]?\s*합신\s*[\)\]]?|예장\s*[\(\[]?\s*합신\s*[\)\]]?/i },
  { name: '대한예수교장로회(대신)', pattern: /대한예수교장로회\s*[\(\[]?\s*대신\s*[\)\]]?|예장\s*[\(\[]?\s*대신\s*[\)\]]?/i },
  { name: '기독교대한감리회', pattern: /기독교대한감리회|감리교|kmc\.or\.kr/i },
  { name: '기독교한국침례회', pattern: /기독교한국침례회|침례교/i },
  { name: '성결교회', pattern: /기독교대한성결교회|예수교대한성결교회|성결교/i },
  { name: '기독교대한하나님의성회(순복음)', pattern: /기독교대한하나님의성회|기하성|여의도순복음|순복음교회/i },
  { name: '한국기독교장로회(기장)', pattern: /한국기독교장로회|기장\s*총회/i },
  { name: '타 종교/교파', pattern: /천주교|가톨릭|구세군|대한성공회|기독교한국루터회/i }
];

const HAPDONG_EXPLICIT_PATTERNS = [
  /대한예수교장로회\s*[\(\[]?\s*합동\s*[\)\]]?/i,
  /대한예수교장로회합동/i,
  /예장\s*[\(\[]?\s*합동\s*[\)\]]?/i,
  /예장합동/i,
  /총회\s*[\(\[]\s*합동\s*[\)\]]/i,
  /gapck\.org/i,
  /\bGAPCK\b/
];

const STEP_TYPE_RULES = [
  { type: '묵도', keywords: ['묵도', '예배로의 부름', '예배의 부름', '묵상기도', '개회', '기원'] },
  { type: '신앙고백', keywords: ['사도신경', '신앙고백', '신앙 고백'] },
  { type: '찬송', keywords: ['찬송', '찬양', '경배와 찬양', '송영', '입례송'] },
  { type: '기도', keywords: ['대표기도', '기도', '통성기도', '합심기도', '축복기도'] },
  { type: '성경봉독', keywords: ['성경봉독', '성경 봉독', '말씀봉독', '본문', '교독문'] },
  { type: '말씀', keywords: ['설교', '말씀', '메시지', '권면', '회고', '추모', '약력', '나눔'] },
  { type: '헌금', keywords: ['헌금', '봉헌'] },
  { type: '주기도문', keywords: ['주기도문', '주 기도문', '축도', '폐회', '마침기도'] }
];

/**
 * Strips HTML tags and normalizes whitespace while preserving line breaks.
 */
export function htmlToCleanText(html) {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<(br|p|div|li|tr|h[1-6])[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function matchVerifiedHapdongDomain(url) {
  if (!url) return null;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    for (const [domain, churchLabel] of Object.entries(VERIFIED_HAPDONG_DOMAINS)) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return { domain, churchLabel };
      }
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

/**
 * Mandatory verification ensuring a worship order originates from a
 * 대한예수교장로회(합동) (GAPCK) affiliated church.
 */
export function verifyHapdongDenomination({ rawText = '', url = '', title = '', sourceName = '' } = {}) {
  const cleanBody = /<[a-z][\s\S]*>/i.test(rawText) ? htmlToCleanText(rawText) : String(rawText || '');
  const combined = [title, sourceName, url, cleanBody].filter(Boolean).join('\n');

  // 1. Strict rejection if another denomination is detected
  for (const rule of OTHER_DENOMINATION_RULES) {
    if (rule.pattern.test(combined)) {
      return {
        verified: false,
        code: 'OTHER_DENOMINATION',
        detectedDenomination: rule.name,
        reason: `타 교단(${rule.name}) 표기가 감지되어 가져오기가 차단되었습니다. 대한예수교장로회(합동) 소속 교회에서 발행한 순서지만 허용됩니다.`
      };
    }
  }

  // 2. Check verified 대한예수교장로회(합동) official church domain
  const domainMatch = matchVerifiedHapdongDomain(url);
  if (domainMatch) {
    return {
      verified: true,
      denomination: HAPDONG_DENOMINATION,
      method: 'verified_domain',
      evidence: `공식 도메인 검증: ${domainMatch.churchLabel} (${domainMatch.domain})`
    };
  }

  // 3. Check explicit 대한예수교장로회(합동) denomination statement in text/metadata
  for (const pattern of HAPDONG_EXPLICIT_PATTERNS) {
    const m = combined.match(pattern);
    if (m) {
      return {
        verified: true,
        denomination: HAPDONG_DENOMINATION,
        method: 'explicit_denomination',
        evidence: `교단 표기 검증: "${m[0].trim()}" 확인`
      };
    }
  }

  // 4. Check verified 대한예수교장로회(합동) affiliated church name in title/source/body
  for (const churchName of VERIFIED_HAPDONG_CHURCH_NAMES) {
    if (combined.includes(churchName)) {
      return {
        verified: true,
        denomination: HAPDONG_DENOMINATION,
        method: 'verified_church',
        evidence: `소속 교회 검증: ${churchName} (${HAPDONG_DENOMINATION})`
      };
    }
  }

  return {
    verified: false,
    code: 'UNVERIFIED_DENOMINATION',
    detectedDenomination: null,
    reason:
      '대한예수교장로회(합동) 소속 교회 발행 여부를 확인할 수 없어 가져오기가 거부되었습니다. 합동 소속 교회 공식 홈페이지 URL을 입력하거나 본문에 "대한예수교장로회(합동)" 또는 "예장합동" 소속 교회 표기가 포함된 순서지를 사용해 주세요.'
  };
}

/**
 * Detects a Bible reference (e.g., "시편 23:1-6", "요한복음 14장", "요 3:16") inside text.
 */
export function extractBibleRef(text) {
  if (!text) return null;
  const sorted = [...BIBLE_BOOKS].sort((a, b) => b.name.length - a.name.length);
  for (const book of sorted) {
    const names = [book.name, book.abbr].filter(Boolean);
    for (const label of names) {
      const re = new RegExp(`${label}\\s*(\\d{1,3})\\s*(?:장|편|:|\\s)`, 'i');
      const m = text.match(re);
      if (m) {
        const ch = parseInt(m[1], 10);
        if (ch >= 1 && ch <= book.chapters) {
          return {
            chapterKey: `${book.id}:${ch}`,
            label: `${book.name} ${ch}${book.id === 'psa' ? '편' : '장'}`
          };
        }
      }
    }
  }
  return null;
}

/**
 * Detects a Hymn number (e.g., "찬송가 491장", "찬송 305장", "새찬송가 608장") inside text.
 */
export function extractHymnNumber(text) {
  if (!text) return null;
  const m = text.match(/(?:새?찬송가?|찬양)\s*(?:제\s*)?(\d{1,3})\s*장?/);
  if (m) {
    const num = parseInt(m[1], 10);
    if (num >= 1 && num <= 645) return num;
  }
  return null;
}

/**
 * Infers the category of a worship order from its title and body.
 */
export function inferWorshipCategory(text) {
  if (/추도|추모|기일|장례|소천|고인/.test(text)) return '추도예배';
  if (/명절|설날|추석|한가위|구정/.test(text)) return '명절예배';
  if (/주일|주일예배/.test(text)) return '주일예배';
  if (/감사|입주|개업|생일|회갑|칠순|팔순/.test(text)) return '감사예배';
  if (/결혼|혼인|임직|취임|송구영신|신년/.test(text)) return '특별예배';
  return '가정예배';
}

function classifyStepType(line) {
  for (const rule of STEP_TYPE_RULES) {
    for (const kw of rule.keywords) {
      if (line.includes(kw)) return rule.type;
    }
  }
  return null;
}

/**
 * Parses raw Korean text or HTML into a structured Worship Order object.
 * Enforces mandatory 대한예수교장로회(합동) verification by default.
 */
export function parseWorshipOrderText(rawInput, options = {}) {
  const { requireHapdong = true } = options;
  const isHtml = /<[a-z][\s\S]*>/i.test(rawInput);
  const titleMatch = isHtml ? rawInput.match(/<title[^>]*>([\s\S]*?)<\/title>/i) : null;
  const cleanText = isHtml ? htmlToCleanText(rawInput) : (rawInput || '').trim();
  const lines = cleanText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const detectedTitle =
    options.title ||
    (titleMatch && titleMatch[1].trim()) ||
    lines.find((l) => /예배|순서지|추도|가정예배/.test(l) && l.length <= 60) ||
    '대한예수교장로회(합동) 예배순서지';

  const verification = verifyHapdongDenomination({
    rawText: rawInput,
    url: options.sourceUrl || '',
    title: detectedTitle,
    sourceName: options.sourceName || ''
  });

  if (requireHapdong && !verification.verified) {
    const err = new Error(verification.reason);
    err.code = verification.code;
    err.verification = verification;
    throw err;
  }

  const steps = [];
  let currentStep = null;

  for (const line of lines) {
    const stripped = line.replace(/^[\d①-⑮]+[.)]\s*|^[-•◈■▶★●※]\s*|^\(\d+\)\s*/, '').trim();
    if (!stripped) continue;

    const stepType = classifyStepType(stripped.slice(0, 26));
    const isLikelyHeader =
      stepType &&
      (stripped.length <= 65 || /[:：·\-|]/.test(stripped.slice(0, 24)) || /^[\d①-⑮◈■▶(]/.test(line));

    if (isLikelyHeader) {
      if (currentStep) steps.push(currentStep);

      const parts = stripped.split(/[:：]/);
      const headerTitle = parts[0].trim();
      const rest = parts.slice(1).join(':').trim();

      let leader = '다같이';
      if (/인도자|사회자|집례/.test(stripped)) leader = '{{leader}}';
      else if (/대표기도|기도자|가족\s*중/.test(stripped)) leader = '{{prayerPerson}}';

      let content = rest;
      if (!content && stepType === '신앙고백') content = STANDARD_TEXTS.apostlesCreed;
      if (!content && stepType === '주기도문' && stripped.includes('주기도문')) content = STANDARD_TEXTS.lordsPrayer;

      currentStep = {
        order: steps.length + 1,
        type: stepType,
        title: stripped.length <= 50 ? stripped : headerTitle,
        leader,
        content,
        bibleRef: extractBibleRef(stripped),
        hymnNumber: extractHymnNumber(stripped)
      };
    } else if (currentStep) {
      currentStep.content = currentStep.content
        ? `${currentStep.content}\n${stripped}`
        : stripped;
      if (!currentStep.bibleRef) currentStep.bibleRef = extractBibleRef(stripped);
      if (!currentStep.hymnNumber) currentStep.hymnNumber = extractHymnNumber(stripped);
    }
  }

  if (currentStep) steps.push(currentStep);

  const finalSteps =
    steps.length >= 2
      ? steps.map((s, idx) => ({
          ...s,
          order: idx + 1,
          content: s.content || `${s.title} 순서에 따라 경건히 진행합니다.`
        }))
      : [
          {
            order: 1,
            type: '묵도',
            title: '가져온 예배순서지 원문',
            leader: '다같이',
            content: lines.slice(0, 40).join('\n'),
            bibleRef: extractBibleRef(cleanText),
            hymnNumber: extractHymnNumber(cleanText)
          }
        ];

  const category = options.category || inferWorshipCategory(`${detectedTitle} ${cleanText.slice(0, 400)}`);

  return {
    id: options.id || `order-live-${Date.now()}`,
    category,
    title: detectedTitle.slice(0, 80),
    subtitle: options.subtitle || `${options.sourceName || '대한예수교장로회(합동) 온라인 수집'} 예배순서지`,
    sourceName: options.sourceName || '대한예수교장로회(합동) 온라인 가져오기',
    sourceUrl: options.sourceUrl || '',
    denomination: HAPDONG_DENOMINATION,
    denominationVerified: verification.verified,
    verificationEvidence: verification.evidence || '',
    syncedAt: new Date().toISOString(),
    isLiveFetched: true,
    meta: {
      honoree: category === '추도예배' ? '故 사랑하는 가족' : '우리 가정',
      occasion: category,
      leader: '인도자',
      prayerPerson: '대표기도자',
      date: new Date().toISOString().slice(0, 10)
    },
    steps: finalSteps
  };
}
