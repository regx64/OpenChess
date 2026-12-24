import {
  editDistance,
  hasHangul,
  isChosungOnly,
  isEcoCode,
  moveTokens,
  normalizeEnglish,
  toChosung,
} from "@/lib/search";
import type { WikiRef } from "@/lib/wikiDoc";

/** 제목·영문 이름·별칭 하나를 비교하기 좋게 바꾼 것 */
interface Label {
  compact: string;
  chosung: string;
  text: string;
  words: string[];
}

export type WikiIndex = { doc: WikiRef; labels: Label[] }[];

/** 일치 정도 (작을수록 먼저) */
const EXACT = 0;
const PREFIX = 1;
const WORD = 2;
const PART = 3;
const TYPO = 4;

const compactText = (text: string) => text.replace(/\s+/g, "").toLowerCase();

export function buildWikiIndex(docs: WikiRef[]): WikiIndex {
  return docs.map((doc) => ({
    doc,
    labels: [doc.title, doc.name, ...doc.aliases].map((label) => {
      const text = normalizeEnglish(label);
      return {
        compact: compactText(label),
        chosung: toChosung(label),
        text,
        words: text.split(/\s+/),
      };
    }),
  }));
}

function matchPart(target: string, query: string): number | null {
  if (target === query) return EXACT;
  const at = target.indexOf(query);
  return at < 0 ? null : at === 0 ? PREFIX : PART;
}

function matchEnglish({ text, words }: Label, query: string): number | null {
  const whole = matchPart(text, query);
  if (whole === EXACT || whole === PREFIX) return whole;

  // 단어마다 비교해 가장 나쁜 일치 정도를 씀
  let worst = WORD;
  for (const token of query.split(/\s+/)) {
    if (words.some((word) => word.startsWith(token))) continue;
    if (text.includes(token)) {
      worst = Math.max(worst, PART);
      continue;
    }
    const allowed = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0;
    if (!words.some((word) => editDistance(token, word, allowed) <= allowed)) {
      return null;
    }
    worst = TYPO;
  }
  return worst;
}

/**
 * 백과 문서 검색: 제목·영문 이름·별칭을 한국어(초성 포함)와 영문(오타 허용)으로 찾습니다.
 * 수순이나 ECO 코드는 오프닝을 찾는 입력이므로 이름이 정확히 같은 문서만 냅니다.
 */
export function searchWiki(
  index: WikiIndex,
  rawQuery: string,
  limit = 6,
): WikiRef[] {
  const query = rawQuery.trim();
  if (!query) return [];

  let match: (label: Label) => number | null;
  if (moveTokens(query) || isEcoCode(query)) {
    const exact = compactText(query).replace(/0(?=-|$)/g, "o");
    match = ({ compact }) => (compact === exact ? EXACT : null);
  } else if (isChosungOnly(query)) {
    match = ({ chosung }) => matchPart(chosung, compactText(query));
  } else if (hasHangul(query)) {
    match = ({ compact }) => matchPart(compact, compactText(query));
  } else {
    const english = normalizeEnglish(query).trim();
    if (!english) return [];
    match = (label) => matchEnglish(label, english);
  }

  const found = index.flatMap(({ doc, labels }) => {
    let best: { rank: number; at: number; length: number } | null = null;
    for (const [at, label] of labels.entries()) {
      const rank = match(label);
      if (rank !== null && (!best || rank < best.rank)) {
        best = { rank, at, length: label.compact.length };
      }
    }
    return best ? [{ doc, ...best }] : [];
  });
  // 오타로 본 결과는 제대로 맞는 문서가 없을 때만
  const hasProper = found.some(({ rank }) => rank < TYPO);
  return found
    .filter(({ rank }) => !hasProper || rank < TYPO)
    .sort((a, b) => a.rank - b.rank || a.at - b.at || a.length - b.length)
    .slice(0, limit)
    .map(({ doc }) => doc);
}
