import { Bomb, Compass, Crosshair, NotebookPen, Radar, ShieldAlert, X } from 'lucide-react';
import {
  type CellId,
  type ClientAbilityAvailability,
  type ClientGameView,
} from '@injured-destroyed/shared';

export type AbilityMode =
  | { kind: 'none' }
  | { kind: 'submarine_relocate'; selectedSubCell: CellId | null }
  | { kind: 'tank_scan' }
  | { kind: 'place_mine' }
  | { kind: 'place_decoy'; pendingCell: CellId | null };

interface ActionBarProps {
  view: ClientGameView;
  isMyTurn: boolean;
  selectedCells: CellId[];
  notesOpen: boolean;
  abilityMode: AbilityMode;
  submitting: boolean;
  contextHint: string;
  onCallSelected: () => void;
  onToggleNotes: () => void;
  onChangeAbilityMode: (mode: AbilityMode) => void;
}

function getShortDisabledReason(avail: ClientAbilityAvailability, isMyTurn: boolean): string {
  if (!avail.enabledByRoom) return 'Turned off for this room';
  if (avail.used) return 'Already used';
  if (!isMyTurn) return 'Wait for your turn';
  if (avail.reasonIfDisabled?.toLowerCase().includes('tank')) return 'No living tank';
  if (avail.reasonIfDisabled?.toLowerCase().includes('submarine')) return 'No living submarine';
  return avail.reasonIfDisabled ?? 'Unavailable';
}

export function ActionBar({
  view,
  isMyTurn,
  selectedCells,
  notesOpen,
  abilityMode,
  submitting,
  contextHint,
  onCallSelected,
  onToggleNotes,
  onChangeAbilityMode,
}: ActionBarProps) {
  const { yourAbilities, roughGrid } = view;

  const singleCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const singleIsCalled = Boolean(singleCell && roughGrid.calls[singleCell]);

  const canCall =
    isMyTurn &&
    abilityMode.kind === 'none' &&
    singleCell !== null &&
    !singleIsCalled &&
    !submitting;

  let callLabel = 'Call it!';
  let callDisabledReason: string | null = null;

  if (selectedCells.length > 1) {
    callDisabledReason = 'Select exactly one cell to call';
  } else if (!isMyTurn) {
    callDisabledReason = 'Wait for your turn';
  } else if (abilityMode.kind !== 'none') {
    callDisabledReason = 'Finish or cancel active ability';
  } else if (!singleCell) {
    callDisabledReason = 'Select a cell first';
  } else if (singleIsCalled) {
    callDisabledReason = `${singleCell} already called`;
  } else {
    callLabel = `Call ${singleCell}!`;
  }

  const abilities = [
    {
      id: 'submarine_relocate' as const,
      name: 'Relocate',
      icon: Compass,
      availability: yourAbilities.submarineRelocate,
      tooltip:
        'Once per game (requires a living Submarine): click a living Submarine on your Fair Grid, then click any empty adjacent cell opponent has not called.',
      isActive: abilityMode.kind === 'submarine_relocate',
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'submarine_relocate'
            ? { kind: 'none' }
            : { kind: 'submarine_relocate', selectedSubCell: null }
        ),
    },
    {
      id: 'tank_scan' as const,
      name: 'Scan',
      icon: Radar,
      availability: yourAbilities.tankScan,
      tooltip:
        'Once per game (requires a living Tank): scan any row (A–J) or column (1–12) to learn "Something here" or "Nothing here" for real living units.',
      isActive: abilityMode.kind === 'tank_scan',
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'tank_scan' ? { kind: 'none' } : { kind: 'tank_scan' }
        ),
    },
    {
      id: 'place_mine' as const,
      name: 'Mine',
      icon: Bomb,
      availability: yourAbilities.mine,
      tooltip:
        'Once per game: click an empty uncalled cell on your Fair Grid to hide a Mine that skips your opponent’s next normal turn if called.',
      isActive: abilityMode.kind === 'place_mine',
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'place_mine' ? { kind: 'none' } : { kind: 'place_mine' }
        ),
    },
    {
      id: 'place_decoy' as const,
      name: 'Decoy',
      icon: ShieldAlert,
      availability: yourAbilities.decoy,
      tooltip:
        'Once per game: click an empty cell on your Fair Grid whose cell and 8 neighbours are uncalled, then choose which unit it pretends to be.',
      isActive: abilityMode.kind === 'place_decoy',
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'place_decoy'
            ? { kind: 'none' }
            : { kind: 'place_decoy', pendingCell: null }
        ),
    },
  ];

  return (
    <footer className="shrink-0 w-full z-20">
      <div className="max-w-[1600px] mx-auto px-3 sm:pl-11 sm:pr-4">
        {/* Context-sensitive hint line */}
        <div
          data-testid="context-hint-line"
          className="text-center font-note text-xs font-bold py-0.5 truncate"
          style={{
            color:
              abilityMode.kind !== 'none'
                ? 'var(--ink-blue)'
                : isMyTurn
                  ? 'var(--ink-primary)'
                  : 'var(--ink-pencil)',
          }}
        >
          {contextHint}
        </div>

        {/* Fixed-height Action Bar (~60-64px, combined with hint ~80px) */}
        <div
          className="notebook-card rounded-xl px-3 py-1.5 h-[62px] flex items-center justify-between gap-3 border"
          style={{ borderColor: 'var(--paper-border)' }}
        >
          {/* Left: Selected cell label + Notes toggle */}
          <div className="flex items-center gap-2 shrink-0 min-w-[180px]">
            <div className="flex flex-col leading-tight">
              <span className="font-note text-[11px] opacity-70" style={{ color: 'var(--ink-pencil)' }}>
                Selection
              </span>
              <span className="font-coord text-sm font-bold" style={{ color: 'var(--ink-blue)' }}>
                {selectedCells.length === 0
                  ? 'None'
                  : selectedCells.length === 1
                    ? selectedCells[0]
                    : `${selectedCells.length} cells`}
              </span>
            </div>

            <button
              type="button"
              data-testid="toggle-notes-btn"
              onClick={onToggleNotes}
              title="Open pencil notes panel (N, right-click, or multi-select)"
              className="h-9 px-2.5 rounded-lg border font-note text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:bg-[var(--paper-card-alt)]"
              style={{
                borderColor: notesOpen ? 'var(--ink-blue)' : 'var(--paper-border)',
                backgroundColor: notesOpen ? 'var(--highlight-cell)' : 'var(--paper-card)',
                color: notesOpen ? 'var(--ink-blue)' : 'var(--ink-primary)',
              }}
            >
              <NotebookPen className="w-3.5 h-3.5" />
              Notes (N)
            </button>
          </div>

          {/* Center: Primary Call it! CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="call-it-btn"
              disabled={!canCall}
              onClick={onCallSelected}
              className="h-11 px-5 rounded-xl font-hand text-2xl font-bold text-white shadow-md inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed leading-none"
              style={{ backgroundColor: 'var(--ink-red)' }}
            >
              <Crosshair className="w-5 h-5" />
              {callLabel}
            </button>

            {callDisabledReason && (
              <span
                data-testid="call-disabled-reason"
                className="font-note text-xs font-bold max-w-[170px] leading-tight"
                style={{ color: 'var(--ink-pencil)' }}
              >
                {callDisabledReason}
              </span>
            )}
          </div>

          {/* Right: 4 Ability Buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            {abilityMode.kind !== 'none' && (
              <button
                type="button"
                onClick={() => onChangeAbilityMode({ kind: 'none' })}
                title="Cancel current ability mode (Esc)"
                className="h-11 px-2.5 rounded-lg border font-note text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--paper-card-alt)]"
                style={{ borderColor: 'var(--ink-red)', color: 'var(--ink-red)' }}
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}

            {abilities.map((a) => {
              const Icon = a.icon;
              const { availability } = a;
              const badgeText = !availability.enabledByRoom
                ? 'Off'
                : availability.used
                  ? 'Used'
                  : 'Available';
              const disabled = !availability.canUseNow;
              const disabledReason = disabled ? getShortDisabledReason(availability, isMyTurn) : null;

              return (
                <button
                  key={a.id}
                  type="button"
                  data-testid={`ability-${a.id}`}
                  disabled={disabled}
                  onClick={a.onClick}
                  title={disabledReason ? `${disabledReason} — ${a.tooltip}` : a.tooltip}
                  className="h-11 px-2.5 rounded-lg border flex flex-col justify-center text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed min-w-[96px]"
                  style={{
                    borderColor: a.isActive ? 'var(--ink-blue)' : 'var(--paper-border)',
                    backgroundColor: a.isActive ? 'var(--highlight-cell)' : 'var(--paper-card)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="inline-flex items-center gap-1 font-note text-xs font-bold leading-none">
                      <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: a.isActive ? 'var(--ink-blue)' : 'var(--ink-primary)' }} />
                      {a.name}
                    </span>
                    <span
                      className="font-coord text-[9px] font-bold px-1 py-0.5 rounded leading-none"
                      style={{
                        backgroundColor:
                          badgeText === 'Available'
                            ? 'rgba(22, 101, 52, 0.14)'
                            : badgeText === 'Used'
                              ? 'rgba(198, 40, 40, 0.12)'
                              : 'var(--paper-card-alt)',
                        color:
                          badgeText === 'Available'
                            ? 'var(--ink-green)'
                            : badgeText === 'Used'
                              ? 'var(--ink-red)'
                              : 'var(--ink-pencil)',
                      }}
                    >
                      {badgeText}
                    </span>
                  </div>
                  {disabledReason ? (
                    <span className="font-note text-[10px] leading-none truncate opacity-80 mt-0.5">
                      {disabledReason}
                    </span>
                  ) : (
                    <span className="font-note text-[10px] leading-none opacity-65 mt-0.5">
                      {a.isActive ? 'Active (Esc)' : 'Click to arm'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
