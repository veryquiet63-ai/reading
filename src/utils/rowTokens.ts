import { PictureId, ReadingRow, RowToken } from '../types/reading';

export const PIC_TOKEN_PREFIX = '@pic:';

export function encodePicToken(pictureId: PictureId): string {
  return `${PIC_TOKEN_PREFIX}${pictureId}`;
}

export function isEncodedPicToken(raw: string): boolean {
  return typeof raw === 'string' && raw.startsWith(PIC_TOKEN_PREFIX);
}

export function decodePicTokenId(raw: string): PictureId {
  return raw.slice(PIC_TOKEN_PREFIX.length);
}

export function rowHasExplicitPicTokens(row: ReadingRow): boolean {
  return row.syllables.some((s) => isEncodedPicToken(s));
}

export function parseRowTokens(row: ReadingRow): RowToken[] {
  if (rowHasExplicitPicTokens(row)) {
    return row.syllables
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .map((raw, idx) => {
        if (isEncodedPicToken(raw)) {
          return {
            id: `${row.id}-tok-${idx}`,
            type: 'picture' as const,
            pictureId: decodePicTokenId(raw),
          };
        }
        return {
          id: `${row.id}-tok-${idx}`,
          type: 'syllable' as const,
          text: raw.trim(),
        };
      });
  }

  const tokens: RowToken[] = row.syllables
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .map((text, idx) => ({
      id: `${row.id}-tok-${idx}`,
      type: 'syllable' as const,
      text: text.trim(),
    }));

  if (row.pictureId && row.pictureId.trim().length > 0) {
    tokens.push({
      id: `${row.id}-tok-pic`,
      type: 'picture' as const,
      pictureId: row.pictureId,
    });
  }

  return tokens;
}

export function serializeTokensToRow(
  rowId: string,
  tokens: ({ type: 'syllable'; text: string } | { type: 'picture'; pictureId: PictureId })[]
): ReadingRow {
  const list = tokens;
  const encoded: string[] = [];
  let firstPictureId = '';

  list.slice(0, 8).forEach((tok) => {
    if (tok.type === 'picture') {
      if (!firstPictureId) firstPictureId = tok.pictureId;
      encoded.push(encodePicToken(tok.pictureId));
    } else if (tok.text.trim()) {
      encoded.push(tok.text.trim());
    }
  });

  return {
    id: rowId,
    syllables: encoded,
    pictureId: firstPictureId,
  };
}
