import { Eraser, HelpCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import { UNIT_META, getAdjacentCells, type CalledCellRecord, type CellId, type UnitType } from '@injured-destroyed/shared';
import {
  NOTE_OPTIONS,
  getEffectiveInjuredTypes,
  type ClientNotesMap,
  type ManualNoteKind,
} from '../utils/notes';
import { UnitIcon } from './UnitIcons';

interface NotesPopoverProps {
  open: boolean;
  selectedCells: CellId[];
  calls: Record<string, CalledCellRecord>;
  notes: ClientNotesMap;
  latestOppRelocateTurn: number;
  canUndo: boolean;
  onApplyNote: (kind: ManualNoteKind) => void;
  onClearNotes: () => void;
  onUndo: () => void;
  onShortcutNothing: (cell: CellId) => void;
  onShortcutInjured: (cell: CellId, unitType: UnitType) => void;
  onClose: () => void;
}

export function NotesPopover({
  open,
  selectedCells,
  calls,
  notes,
  latestOppRelocateTurn,
  canUndo,
  onApplyNote,
  onClearNotes,
  onUndo,
  onShortcutNothing,
  onShortcutInjured,
  onClose,
}: NotesPopoverProps) {
  if (!open || selectedCells.length === 0) return null;

  const isMulti = selectedCells.length > 1;
  const singleCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const singleCall = singleCell ? calls[singleCell] : undefined;
  const singleNote = singleCell ? notes[singleCell] : undefined;

  const effectiveInjured = singleCall
    ? getEffectiveInjuredTypes(singleCall, latestOppRelocateTurn).visible
    : [];

  const uncalledNeighborsCount = singleCell
    ? getAdjacentCells(singleCell).filter((n) => !calls[n]).length
    : 0;
  const unmarkedUncalledNeighborsCount = singleCell
    ? getAdjacentCells(singleCell).filter((n) => !calls[n] && !notes[n]).length
    : 0;

  return (
    <div
      data-testid="notes-popover"
      role="region"
      aria-label="Rough Grid notes panel"
      className="notebook-card rounded-xl p-3 border-2 shadow-2xl w-[280px] space-y-2.5"
      style={{ borderColor: 'var(--ink-blue)' }}
    >
      {/* Header + Selection Count */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--paper-border)]">
        <div className="min-w-0">
          <div className="font-hand text-xl font-bold leading-none" style={{ color: 'var(--ink-blue)' }}>
            Pencil Notes
          </div>
          <div data-testid="selection-counter" className="font-coord text-[11px] font-bold opacity-80">
            {isMulti ? `${selectedCells.length} cells selected` : `${singleCell} selected`}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo the last note action (Ctrl/Cmd+Z)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border font-note text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--paper-card-alt)]"
            style={{ borderColor: 'var(--paper-border)' }}
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes panel"
            title="Close notes panel (Esc or N)"
            className="p-1 rounded-md border cursor-pointer hover:bg-[var(--paper-card-alt)]"
            style={{ borderColor: 'var(--paper-border)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Manual Note Options (all 6 options, disabled cleanly if only called cell selected) */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-note opacity-75" style={{ color: 'var(--ink-pencil)' }}>
          {singleCall
            ? 'This cell is already called. Pick uncalled cells to jot manual notes, or use a neighbour shortcut below:'
            : isMulti
              ? 'Apply a pencil reminder to all selected uncalled cells:'
              : 'Pick a pencil reminder (notes never affect game rules):'}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {NOTE_OPTIONS.map((opt) => {
            const active =
              !isMulti && singleNote?.kind === opt.kind;
            const disabled = Boolean(singleCall);

            return (
              <button
                key={opt.kind}
                type="button"
                disabled={disabled}
                onClick={() => onApplyNote(opt.kind)}
                title={opt.tooltip}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left font-note text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--paper-card-alt)]"
                style={{
                  borderColor: active ? 'var(--ink-blue)' : 'var(--paper-border)',
                  backgroundColor: active ? 'var(--highlight-cell)' : 'var(--paper-card)',
                  color: 'var(--ink-primary)',
                }}
              >
                {opt.kind === 'empty' ? (
                  <X className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                ) : opt.kind === 'maybe_any' ? (
                  <HelpCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                ) : opt.unitType ? (
                  <UnitIcon type={opt.unitType} className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                ) : null}
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={Boolean(singleCall)}
          onClick={onClearNotes}
          title="Remove pencil notes from the selected cells."
          className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border font-note text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--paper-card-alt)]"
          style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-red)' }}
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear note
        </button>
      </div>

      {/* 5d. Smart Shortcut Buttons when a single called cell with a result is selected */}
      {singleCell && singleCall && (singleCall.hit === 'nothing' && effectiveInjured.length === 0 || effectiveInjured.length > 0) && (
        <div
          className="pt-2 border-t border-dashed space-y-1.5"
          style={{ borderColor: 'var(--paper-border)' }}
        >
          <div className="flex items-center gap-1 font-note text-xs font-bold" style={{ color: 'var(--ink-blue)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            Smart Neighbour Shortcuts
          </div>

          {singleCall.hit === 'nothing' && effectiveInjured.length === 0 && (
            <button
              type="button"
              data-testid="shortcut-mark-empty"
              disabled={uncalledNeighborsCount === 0}
              onClick={() => onShortcutNothing(singleCell)}
              title="Nothing here means no living units touch this cell, so uncalled neighbours can safely be marked Empty."
              className="w-full px-2.5 py-1.5 rounded-lg border font-note text-xs font-bold text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 hover:bg-[var(--paper-card-alt)]"
              style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-primary)' }}
            >
              <span>Mark neighbours: empty</span>
              <span className="font-coord text-[10px] opacity-75">
                {uncalledNeighborsCount} cells
              </span>
            </button>
          )}

          {effectiveInjured.map((unitType) => {
            const label = UNIT_META[unitType].label;
            return (
              <button
                key={unitType}
                type="button"
                data-testid={`shortcut-mark-${unitType}`}
                disabled={unmarkedUncalledNeighborsCount === 0}
                onClick={() => onShortcutInjured(singleCell, unitType)}
                title={`${label} injured means a living ${label} touches this cell, so it is in one of its uncalled, unmarked neighbours.`}
                className="w-full px-2.5 py-1.5 rounded-lg border font-note text-xs font-bold text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 hover:bg-[var(--paper-card-alt)]"
                style={{ borderColor: 'var(--ink-blue)', backgroundColor: 'var(--highlight-cell)', color: 'var(--ink-blue)' }}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <UnitIcon type={unitType} className="w-3.5 h-3.5 shrink-0" />
                  Mark neighbours: maybe {label}
                </span>
                <span className="font-coord text-[10px] shrink-0">
                  {unmarkedUncalledNeighborsCount} free
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

