import { Chess } from "chess.js";
import type { WikiDoc } from "./wikiDoc";

/** 링크가 실제 대상을 가리키는지 확인할 때 쓰는 목록 */
export interface WikiCheckContext {
  /** "분류/슬러그" */
  docs: Set<string>;
  openings: Set<string>;
  games: Set<string>;
}

/** PGN을 읽지 못하면 이유를, 문제가 없으면 null */
function pgnError(pgn: string): string | null {
  try {
    new Chess().loadPgn(pgn);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

const isHttpUrl = (value: unknown) =>
  typeof value === "string" &&
  /^https?:$/.test(URL.canParse(value) ? new URL(value).protocol : "");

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
  if (doc.category === "players" && !doc.years) errors.push("'years' 없음");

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
      .match(/^<BoardLine\s+pgn='([^']+)'\s*>/)?.[1];
    if (!pgn) {
      errors.push("BoardLine은 <BoardLine pgn='...'> 형식으로 써야 함");
      continue;
    }
    const error = pgnError(pgn);
    if (error) errors.push(`BoardLine 오류 "${pgn}" – ${error}`);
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
  missing("오프닝 문서", doc.openings, context.openings);
  missing("명국", doc.games, context.games);

  return errors;
}
