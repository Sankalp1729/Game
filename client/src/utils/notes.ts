import {
  getAdjacentCells,
  type CalledCellRecord,
  type CellId,
  type PublicLogEntry,
  type UnitType,
} from '@injured-destroyed/shared';

export type ManualNoteKind =
  | 'empty'
  | 'maybe_any'
  | 'maybe_submarine'
  | 'maybe_tank'
  | 'maybe_firefighter'
  | 'maybe_army';

export interface ClientCellNote {
  kind: ManualNoteKind;
  fromNothingShortcut?: boolean;
  fromInjuredShortcut?: boolean;
  outdated?: boolean;
}

export type ClientNotesMap = Record<string, ClientCellNote>;

export interface NoteOptionDefinition {
  kind: ManualNoteKind;
  label: string;
  unitType?: UnitType;
  tooltip: string;
}

export const NOTE_OPTIONS: readonly NoteOptionDefinition[] = [
  {
    kind: 'empty',
    label: 'Empty',
    tooltip: "Mark cells as Empty when you're sure nothing is hiding there.",
  },
  {
    kind: 'maybe_any',
    label: 'Maybe something',
    tooltip: 'Mark cells when you think a unit may be here, but the type is unknown.',
  },
  {
    kind: 'maybe_submarine',
    label: 'Maybe Submarine',
    unitType: 'submarine',
    tooltip: 'Mark cells where an enemy Submarine might be hiding (cleared if it relocates).',
  },
  {
    kind: 'maybe_tank',
    label: 'Maybe Tank',
    unitType: 'tank',
    tooltip: 'Mark cells where an enemy Tank might be positioned.',
  },
  {
    kind: 'maybe_firefighter',
    label: 'Maybe Firefighter',
    unitType: 'firefighter',
    tooltip: 'Mark cells where an enemy Firefighter might be positioned.',
  },
  {
    kind: 'maybe_army',
    label: 'Maybe Army',
    unitType: 'army',
    tooltip: 'Mark cells where an enemy Army might be positioned.',
  },
];

export function unitTypeToNoteKind(unitType: UnitType): ManualNoteKind {
  switch (unitType) {
    case 'submarine':
      return 'maybe_submarine';
    case 'tank':
      return 'maybe_tank';
    case 'firefighter':
      return 'maybe_firefighter';
    case 'army':
      return 'maybe_army';
  }
}

export function noteKindToUnitType(kind: ManualNoteKind): UnitType | null {
  switch (kind) {
    case 'maybe_submarine':
      return 'submarine';
    case 'maybe_tank':
      return 'tank';
    case 'maybe_firefighter':
      return 'firefighter';
    case 'maybe_army':
      return 'army';
    default:
      return null;
  }
}

export function describeNoteKind(note: ClientCellNote): string {
  const def = NOTE_OPTIONS.find((o) => o.kind === note.kind);
  const base = def?.label ?? 'Note';
  return note.outdated ? `${base} (may be outdated)` : base;
}

export function applyNoteToCells(
  prev: ClientNotesMap,
  cells: CellId[],
  kind: ManualNoteKind,
  calls: Record<string, CalledCellRecord>,
  flags?: { fromNothingShortcut?: boolean; fromInjuredShortcut?: boolean }
): ClientNotesMap {
  let changed = false;
  const next: ClientNotesMap = { ...prev };
  for (const cell of cells) {
    if (calls[cell]) continue; // Skip already-called cells
    next[cell] = {
      kind,
      ...(flags?.fromNothingShortcut ? { fromNothingShortcut: true } : {}),
      ...(flags?.fromInjuredShortcut ? { fromInjuredShortcut: true } : {}),
    };
    changed = true;
  }
  return changed ? next : prev;
}

export function clearNotesOnCells(
  prev: ClientNotesMap,
  cells: CellId[]
): ClientNotesMap {
  let changed = false;
  const next: ClientNotesMap = { ...prev };
  for (const cell of cells) {
    if (next[cell]) {
      delete next[cell];
      changed = true;
    }
  }
  return changed ? next : prev;
}

export function applyNothingNeighborsShortcut(
  prev: ClientNotesMap,
  centerCell: CellId,
  calls: Record<string, CalledCellRecord>
): { next: ClientNotesMap; markedCount: number } {
  const targets = getAdjacentCells(centerCell).filter((n) => !calls[n]);
  const next = applyNoteToCells(prev, targets, 'empty', calls, {
    fromNothingShortcut: true,
  });
  return { next, markedCount: targets.length };
}

export function applyInjuredNeighborsShortcut(
  prev: ClientNotesMap,
  centerCell: CellId,
  unitType: UnitType,
  calls: Record<string, CalledCellRecord>
): { next: ClientNotesMap; markedCount: number } {
  // Only mark uncalled, unmarked neighbours
  const targets = getAdjacentCells(centerCell).filter((n) => !calls[n] && !prev[n]);
  const next = applyNoteToCells(prev, targets, unitTypeToNoteKind(unitType), calls, {
    fromInjuredShortcut: true,
  });
  return { next, markedCount: targets.length };
}

export function applySubmarineRelocationToNotes(prev: ClientNotesMap): {
  next: ClientNotesMap;
  erasedSubCount: number;
  outdatedEmptyCount: number;
} {
  const next: ClientNotesMap = {};
  let erasedSubCount = 0;
  let outdatedEmptyCount = 0;

  for (const [cell, note] of Object.entries(prev)) {
    if (note.kind === 'maybe_submarine') {
      erasedSubCount += 1;
      continue;
    }
    if (note.kind === 'empty' && note.fromNothingShortcut) {
      outdatedEmptyCount += 1;
      next[cell] = { ...note, outdated: true };
      continue;
    }
    next[cell] = note;
  }

  return { next, erasedSubCount, outdatedEmptyCount };
}

export function getLatestOpponentRelocateTurn(logs: PublicLogEntry[], you: 0 | 1): number {
  let maxTurn = 0;
  for (const entry of logs) {
    if (entry.kind === 'submarine_relocate' && entry.actor !== you) {
      if (entry.turnNumber > maxTurn) maxTurn = entry.turnNumber;
    }
  }
  return maxTurn;
}

export function getEffectiveInjuredTypes(
  call: CalledCellRecord,
  latestOppRelocateTurn: number
): { visible: UnitType[]; erasedSubmarineClue: boolean } {
  if (latestOppRelocateTurn > 0 && call.turnNumber < latestOppRelocateTurn) {
    const hadSub = call.injuredTypes.includes('submarine');
    return {
      visible: call.injuredTypes.filter((t) => t !== 'submarine'),
      erasedSubmarineClue: hadSub,
    };
  }
  return { visible: call.injuredTypes, erasedSubmarineClue: false };
}

