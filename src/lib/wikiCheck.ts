import { Chess } from "chess.js";
import { TERM_GROUPS, type WikiDoc } from "./wikiDoc";

/** 링크가 실제 대상을 가리키는지 확인할 때 쓰는 목록 */
export interface WikiCheckContext {
  /** "분류/슬러그" */
  docs: Set<string>;
  openings: Set<string>;
  games: Set<string>;
}

/** 캐슬링 권리에 필요한 킹과 룩의 자리 */
const CASTLING_HOMES = {
  K: ["e1", "h1"],
  Q: ["e1", "a1"],
  k: ["e8", "h8"],
  q: ["e8", "a8"],
} as const;

/** chess.js가 걸러내지 않는, 실제로 나올 수 없는 배치의 이유 */
function positionError(fen: string): string | null {
  const chess = new Chess(fen);
  const [, turn, castling] = fen.split(" ");
  for (const [right, [king, rook]] of Object.entries(CASTLING_HOMES)) {
    if (!castling.includes(right)) continue;
    const color = right === right.toUpperCase() ? "w" : "b";
    const at = (square: typeof king | typeof rook, type: string) => {
      const piece = chess.get(square);
      return piece?.type === type && piece.color === color;
    };
    if (!at(king, "k") || !at(rook, "r")) {
      return `캐슬링 권리 ${right}에 맞는 킹과 룩이 제자리에 없음`;
    }
  }
  const [king] = chess.findPiece({
    type: "k",
    color: turn === "w" ? "b" : "w",
  });
  if (chess.isAttacked(king, turn === "w" ? "w" : "b")) {
    return "둘 차례가 아닌 쪽의 킹이 체크를 받고 있음";
  }
  return null;
}

/** PGN을 읽지 못하면 이유를, 문제가 없으면 null */
function pgnError(pgn: string): string | null {
  try {
    const fen = pgn.match(/\[FEN "([^"]*)"\]/)?.[1];
    const error = fen && positionError(fen);
    if (error) return error;
    new Chess().loadPgn(pgn);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

const isHttpUrl = (value: unknown) =>
  typeof value === "string" &&
  /^https?:$/.test(URL.canParse(value) ? new URL(value).protocol : "");

/** 본문의 <Term>이 있는 용어를 가리키는지 검사합니다 (오프닝 해설과 백과가 함께 씀) */
export function checkTerms(content: string, docs: Set<string>): string[] {
  const errors: string[] = [];
  for (const { index } of content.matchAll(/<Term\b/g)) {
    const id = content
      .slice(index)
      .match(/^<Term id="([^"]+)">[^<]+<\/Term>/)?.[1];
    if (!id) {
      errors.push('Term은 <Term id="...">이름</Term> 형식으로 써야 함');
    } else if (!docs.has(`terms/${id}`)) {
      errors.push(`없는 용어: terms/${id}`);
    }
  }
  if (/^#+ .*<Term\b/m.test(content)) {
    errors.push("제목에는 Term을 쓸 수 없음");
  }
  if (/\[[^\]\n]*<Term\b[^\]\n]*\]\(/.test(content)) {
    errors.push("링크 안에는 Term을 쓸 수 없음");
  }
  return errors;
}

/** 문서 하나를 검사해 오류 목록을 돌려줍니다 */
export function checkWikiDoc(
  doc: WikiDoc,
  content: string,
  context: WikiCheckContext,
): string[] {
  const errors: string[] = [];

  for (const key of ["title", "name", "summary"] as const) {
    if (!doc[key]) errors.push(`'${key}' 없음`);
  }
  if (!/^[a-z]+(-[a-z]+)*$/.test(doc.slug)) {
    errors.push(`슬러그는 영문 소문자와 '-'만 쓸 수 있음: ${doc.slug}`);
  }
  if (doc.category === "terms" && doc.summary.length > 80) {
    errors.push(`용어의 summary는 80자 이하 (지금 ${doc.summary.length}자)`);
  }
  if (doc.category === "terms" && !TERM_GROUPS.includes(doc.group ?? "")) {
    errors.push(`'group'은 다음 중 하나여야 함: ${TERM_GROUPS.join(", ")}`);
  }
  if (doc.category === "players") {
    if (!/^\d{4}(–\d{4}|년생)$/.test(doc.years ?? "")) {
      errors.push("'years'는 1836–1900 또는 1951년생 형식으로 써야 함");
    }
    // 선수 문서는 세계 챔피언만 실음
    if (!/^\d{4}–(\d{4}|현재)(, \d{4}–(\d{4}|현재))*$/.test(doc.reign ?? "")) {
      errors.push("'reign'은 1886–1894 형식으로 써야 함 (여러 번이면 쉼표로)");
    }
  }

  const required =
    doc.category === "players" || doc.category === "history" ? 2 : 1;
  if (doc.sources.length < required) {
    errors.push(`출처 ${required}개 이상 필요 (지금 ${doc.sources.length}개)`);
  }
  for (const source of doc.sources) {
    if (!source?.title || !isHttpUrl(source.url)) {
      errors.push(`출처에 제목과 주소가 필요함: ${JSON.stringify(source)}`);
    }
  }

  if (doc.board) {
    const error = pgnError(doc.board);
    if (error) errors.push(`board 오류 – ${error}`);
  }
  const lines = [...content.matchAll(/<BoardLine\b/g)];
  if (lines.length && !doc.board) {
    errors.push("BoardLine을 쓰려면 board가 필요함");
  }
  for (const { index } of lines) {
    const pgn = content
      .slice(index)
      .match(/^<BoardLine\s+pgn=(["'])(.+?)\1\s*>/)?.[2];
    if (!pgn) {
      errors.push("BoardLine은 <BoardLine pgn='...'> 형식으로 써야 함");
      continue;
    }
    const error = pgnError(pgn);
    if (error) errors.push(`BoardLine 오류 "${pgn}" – ${error}`);
  }
  // 버튼 안의 용어는 링크라서, 누르면 보드 대신 용어 문서로 넘어감
  if (/<BoardLine\b(?:(?!<\/BoardLine>)[^])*<Term\b/.test(content)) {
    errors.push("BoardLine 안에는 Term을 쓸 수 없음");
  }
  for (const [, line] of content.matchAll(/`(1\. [^`]+)`/g)) {
    const error = pgnError(line);
    if (error) errors.push(`잘못된 수순 "${line}" – ${error}`);
  }

  const missing = (label: string, ids: string[], known: Set<string>) => {
    for (const id of ids) {
      if (!known.has(id)) errors.push(`없는 ${label}: ${id}`);
    }
  };
  missing("문서", doc.related, context.docs);
  const inline = [...content.matchAll(/\]\(\/wiki\/([^)#]+)/g)].map(
    (m) => m[1],
  );
  missing("문서", inline, context.docs);
  errors.push(...checkTerms(content, context.docs));
  missing("오프닝 문서", doc.openings, context.openings);
  missing("명국", doc.games, context.games);

  return errors;
}
