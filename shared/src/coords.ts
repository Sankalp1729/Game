import { COLS, ROWS, type CellId, type ColNumber, type RowLetter } from './types.js';

export interface ParsedCell {
  id: CellId;
  row: RowLetter;
  col: ColNumber;
  rowIndex: number;
  colIndex: number;
}

const CELL_REGEX = /^([A-J])(1[0-2]|[1-9])$/;

export const ALL_CELLS: readonly CellId[] = ROWS.flatMap((row) =>
  COLS.map((col) => `${row}${col}` as CellId)
);

export function isValidCell(cell: string): cell is CellId {
  return CELL_REGEX.test(cell);
}

export function normalizeCellId(raw: string): CellId | null {
  const trimmed = raw.trim().toUpperCase();
  return isValidCell(trimmed) ? trimmed : null;
}

export function parseCellId(cell: string): ParsedCell | null {
  const match = CELL_REGEX.exec(cell);
  if (!match) return null;
  const row = match[1] as RowLetter;
  const col = Number(match[2]) as ColNumber;
  const rowIndex = ROWS.indexOf(row);
  const colIndex = col - 1;
  return {
    id: cell as CellId,
    row,
    col,
    rowIndex,
    colIndex,
  };
}

export function formatCellId(rowIndex: number, colIndex: number): CellId | null {
  if (rowIndex < 0 || rowIndex >= ROWS.length || colIndex < 0 || colIndex >= COLS.length) {
    return null;
  }
  return `${ROWS[rowIndex]}${COLS[colIndex]}` as CellId;
}

export function getAdjacentCells(cell: CellId): CellId[] {
  const parsed = parseCellId(cell);
  if (!parsed) return [];
  const neighbors: CellId[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const candidate = formatCellId(parsed.rowIndex + dr, parsed.colIndex + dc);
      if (candidate) neighbors.push(candidate);
    }
  }
  return neighbors;
}

export function areAdjacent(a: CellId, b: CellId): boolean {
  const pa = parseCellId(a);
  const pb = parseCellId(b);
  if (!pa || !pb || pa.id === pb.id) return false;
  return Math.abs(pa.rowIndex - pb.rowIndex) <= 1 && Math.abs(pa.colIndex - pb.colIndex) <= 1;
}

export function getRowCells(row: RowLetter): CellId[] {
  return COLS.map((col) => `${row}${col}` as CellId);
}

export function getColCells(col: ColNumber): CellId[] {
  return ROWS.map((row) => `${row}${col}` as CellId);
}

export function isValidRowLetter(value: unknown): value is RowLetter {
  return typeof value === 'string' && (ROWS as readonly string[]).includes(value);
}

export function isValidColNumber(value: unknown): value is ColNumber {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12;
}

