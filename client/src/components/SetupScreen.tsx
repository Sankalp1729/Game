import { useEffect, useState } from 'react';
import { Check, Copy, RotateCcw, Shuffle } from 'lucide-react';
import {
  TOTAL_UNITS_PER_PLAYER,
  UNIT_META,
  UNIT_ROSTER_COUNTS,
  UNIT_TYPES,
  randomizePlacements,
  type BoardUnit,
  type CellId,
  type ClientGameView,
  type UnitPlacementInput,
  type UnitType,
} from '@injured-destroyed/shared';
import { NotebookGrid } from './NotebookGrid';
import { UnitIcon } from './UnitIcons';
import { soundEngine } from '../utils/sound';

interface SetupScreenProps {
  view: ClientGameView;
  onPlaceUnits: (placements: UnitPlacementInput[]) => Promise<{ ok: boolean; error?: string }>;
  onSetReady: (ready: boolean) => Promise<{ ok: boolean; error?: string }>;
}

export function SetupScreen({ view, onPlaceUnits, onSetReady }: SetupScreenProps) {
  const [localPlacements, setLocalPlacements] = useState<UnitPlacementInput[]>(() =>
    view.fairGrid.units.map((u) => ({ type: u.type, cell: u.cell }))
  );
  const [activeTrayType, setActiveTrayType] = useState<UnitType | null>('submarine');
  const [copied, setCopied] = useState(false);

  // Sync if server resets placements on rematch
  useEffect(() => {
    if (view.fairGrid.units.length > 0 && localPlacements.length === 0) {
      setLocalPlacements(view.fairGrid.units.map((u) => ({ type: u.type, cell: u.cell })));
    }
  }, [view.fairGrid.units, localPlacements.length]);

  const countsPlaced: Record<UnitType, number> = {
    submarine: 0,
    tank: 0,
    firefighter: 0,
    army: 0,
  };
  for (const p of localPlacements) {
    countsPlaced[p.type] += 1;
  }

  const remainingFor = (t: UnitType) => UNIT_ROSTER_COUNTS[t] - countsPlaced[t];

  const selectNextRemainingType = (
    nextList: UnitPlacementInput[],
    current: UnitType | null
  ): UnitType | null => {
    const nextCounts: Record<UnitType, number> = { submarine: 0, tank: 0, firefighter: 0, army: 0 };
    for (const p of nextList) nextCounts[p.type] += 1;
    if (current && UNIT_ROSTER_COUNTS[current] - nextCounts[current] > 0) return current;
    return UNIT_TYPES.find((t) => UNIT_ROSTER_COUNTS[t] - nextCounts[t] > 0) ?? null;
  };

  const commitPlacements = async (nextList: UnitPlacementInput[]) => {
    setLocalPlacements(nextList);
    if (nextList.length === TOTAL_UNITS_PER_PLAYER) {
      await onPlaceUnits(nextList);
    }
  };

  const handleCellClick = (cell: CellId) => {
    if (view.yourReady) return;
    const existingIdx = localPlacements.findIndex((p) => p.cell === cell);
    if (existingIdx !== -1) {
      const removed = localPlacements[existingIdx];
      const next = localPlacements.filter((_, i) => i !== existingIdx);
      setLocalPlacements(next);
      setActiveTrayType(removed.type);
      soundEngine.playPenScribble();
      return;
    }

    if (!activeTrayType || remainingFor(activeTrayType) <= 0) return;
    const next = [...localPlacements, { type: activeTrayType, cell }];
    soundEngine.playPenScribble();
    setActiveTrayType(selectNextRemainingType(next, activeTrayType));
    void commitPlacements(next);
  };

  const handleCellDrop = (
    targetCell: CellId,
    payload: { unitType?: UnitType; fromCell?: CellId }
  ) => {
    if (view.yourReady || !payload.unitType) return;
    const targetOccupiedIdx = localPlacements.findIndex((p) => p.cell === targetCell);

    if (payload.fromCell) {
      const fromIdx = localPlacements.findIndex((p) => p.cell === payload.fromCell);
      if (fromIdx === -1) return;
      const next = [...localPlacements];
      if (targetOccupiedIdx !== -1) {
        const tmp = next[fromIdx].cell;
        next[fromIdx] = { ...next[fromIdx], cell: targetCell };
        next[targetOccupiedIdx] = { ...next[targetOccupiedIdx], cell: tmp };
      } else {
        next[fromIdx] = { ...next[fromIdx], cell: targetCell };
      }
      soundEngine.playPenScribble();
      void commitPlacements(next);
    } else {
      if (remainingFor(payload.unitType) <= 0 || targetOccupiedIdx !== -1) return;
      const next = [...localPlacements, { type: payload.unitType, cell: targetCell }];
      soundEngine.playPenScribble();
      setActiveTrayType(selectNextRemainingType(next, activeTrayType));
      void commitPlacements(next);
    }
  };

  const handleRandomize = () => {
    if (view.yourReady) return;
    const rand = randomizePlacements();
    soundEngine.playPenScribble();
    setActiveTrayType(null);
    void commitPlacements(rand);
  };

  const handleReset = () => {
    if (view.yourReady) return;
    soundEngine.playPenScribble();
    setLocalPlacements([]);
    setActiveTrayType('submarine');
  };

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${view.roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Share this invite link:', shareUrl);
    }
  };

  const boardUnits: BoardUnit[] = localPlacements.map((p, idx) => ({
    id: `${p.type}-${idx}`,
    type: p.type,
    cell: p.cell,
    alive: true,
  }));

  const allPlaced = localPlacements.length === TOTAL_UNITS_PER_PLAYER;
  const remainingTotal = TOTAL_UNITS_PER_PLAYER - localPlacements.length;

  return (
    <div className="h-full min-h-0 max-w-6xl w-full mx-auto px-3 sm:pl-11 sm:pr-4 py-2 flex flex-col gap-2 overflow-hidden">
      {/* Top Plain-Language Instruction & Room Strip */}
      <div className="notebook-card rounded-xl px-4 py-2 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <p className="font-hand text-2xl font-bold leading-none truncate" style={{ color: 'var(--ink-blue)' }}>
            Place all 8 units anywhere. Your opponent can&apos;t see them
          </p>
          <span
            data-testid="setup-progress-label"
            className="font-coord text-xs font-bold px-2.5 py-0.5 rounded-full border shrink-0"
            style={{
              borderColor: allPlaced ? 'var(--ink-green)' : 'var(--ink-blue)',
              backgroundColor: allPlaced ? 'rgba(22, 101, 52, 0.12)' : 'var(--highlight-cell)',
              color: allPlaced ? 'var(--ink-green)' : 'var(--ink-blue)',
            }}
          >
            {localPlacements.length} of {TOTAL_UNITS_PER_PLAYER} placed
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!view.isBotMatch ? (
            <>
              <span className="font-coord text-xs font-bold px-2 py-1 rounded bg-[var(--paper-card-alt)]">
                Room Code: <span style={{ color: 'var(--ink-blue)' }}>{view.roomCode}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-note text-xs font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
                style={{ borderColor: 'var(--paper-border)' }}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Invite Link'}
              </button>
            </>
          ) : (
            <span
              className="px-2.5 py-1 rounded-lg border font-note text-xs font-bold capitalize"
              style={{
                borderColor: 'var(--ink-green)',
                color: 'var(--ink-green)',
                backgroundColor: 'rgba(22, 101, 52, 0.1)',
              }}
            >
              Solo vs {view.botDifficulty} Bot
            </span>
          )}
        </div>
      </div>

      {/* Main Single-Screen Setup Split */}
      <div className="flex-1 min-h-0 flex gap-3 items-stretch overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 h-full">
          <NotebookGrid
            title="Fair Grid — Secret Unit Placement"
            subtitle={
              activeTrayType && remainingFor(activeTrayType) > 0
                ? `Selected ${UNIT_META[activeTrayType].label}: click any cell to place it, or drag units onto cells.`
                : 'Drag or click any placed unit to move it.'
            }
            mode="setup"
            heightReservePx={195}
            units={boardUnits}
            draggableUnits={!view.yourReady}
            onCellClick={handleCellClick}
            onCellDrop={handleCellDrop}
          />
        </div>

        {/* Unit Tray & Ready Controls */}
        <aside className="w-[330px] shrink-0 notebook-card rounded-xl p-3 flex flex-col justify-between gap-2 overflow-hidden">
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-1 border-b border-[var(--paper-border)]">
              <h2 className="font-hand text-2xl font-bold leading-none">Unit Tray</h2>
              <span className="font-note text-xs font-bold" style={{ color: 'var(--ink-pencil)' }}>
                {remainingTotal > 0 ? `Place your remaining ${remainingTotal} units` : 'All 8 placed!'}
              </span>
            </div>

            <div className="space-y-1.5">
              {UNIT_TYPES.map((t) => {
                const rem = remainingFor(t);
                const meta = UNIT_META[t];
                const isSelected = activeTrayType === t && rem > 0;
                return (
                  <div
                    key={t}
                    draggable={!view.yourReady && rem > 0}
                    onDragStart={(e) => {
                      if (view.yourReady || rem <= 0) return;
                      const payload = JSON.stringify({ unitType: t });
                      e.dataTransfer.setData('application/json', payload);
                      e.dataTransfer.setData('text/plain', payload);
                      e.dataTransfer.effectAllowed = 'copyMove';
                      setActiveTrayType(t);
                    }}
                    onClick={() => {
                      if (!view.yourReady && rem > 0) setActiveTrayType(t);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !view.yourReady && rem > 0) {
                        e.preventDefault();
                        setActiveTrayType(t);
                      }
                    }}
                    className={`flex items-center justify-between p-2 rounded-xl border-2 transition-all cursor-pointer select-none ${
                      isSelected ? 'ring-2 ring-[var(--ink-blue)]/30' : ''
                    }`}
                    style={{
                      borderColor: isSelected ? 'var(--ink-blue)' : 'var(--paper-border)',
                      backgroundColor: isSelected ? 'var(--highlight-cell)' : 'var(--paper-card)',
                      opacity: rem === 0 ? 0.5 : 1,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0"
                        style={{
                          borderColor: isSelected ? 'var(--ink-blue)' : 'var(--paper-border)',
                          backgroundColor: 'var(--paper-card)',
                        }}
                      >
                        <UnitIcon
                          type={t}
                          className="w-5 h-5"
                          style={{ color: isSelected ? 'var(--ink-blue)' : 'var(--ink-primary)' }}
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="font-note font-bold text-sm leading-tight truncate">
                          {meta.label}
                          {isSelected && <span className="ml-1.5 text-[10px]" style={{ color: 'var(--ink-blue)' }}>(Selected)</span>}
                        </div>
                        <div className="font-note text-[11px] opacity-75 truncate">
                          {meta.abilityName ? meta.abilityName : 'Standard 1-cell unit'}
                        </div>
                      </div>
                    </div>
                    <span className="font-coord text-xs font-bold px-2 py-0.5 rounded bg-[var(--paper-card-alt)] shrink-0">
                      &times;{rem}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={view.yourReady}
                onClick={handleRandomize}
                className="py-1.5 px-2.5 rounded-xl border font-note font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--paper-card-alt)] disabled:opacity-45"
                style={{ borderColor: 'var(--paper-border)' }}
              >
                <Shuffle className="w-4 h-4" /> Randomize
              </button>
              <button
                type="button"
                disabled={view.yourReady}
                onClick={handleReset}
                className="py-1.5 px-2.5 rounded-xl border font-note font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--paper-card-alt)] disabled:opacity-45"
                style={{ borderColor: 'var(--paper-border)' }}
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>

            {!view.yourReady ? (
              <button
                type="button"
                disabled={!allPlaced || !view.opponentJoined}
                onClick={async () => {
                  const placed = await onPlaceUnits(localPlacements);
                  if (placed.ok) {
                    await onSetReady(true);
                  }
                }}
                className="w-full py-2.5 rounded-xl font-hand text-2xl font-bold text-white cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-45 leading-none"
                style={{ backgroundColor: 'var(--ink-green)' }}
              >
                {!view.opponentJoined
                  ? 'Waiting for Opponent...'
                  : allPlaced
                    ? 'Ready for Battle!'
                    : `Place ${remainingTotal} More`}
              </button>
            ) : (
              <div className="space-y-1.5">
                <div
                  className="py-2 px-3 rounded-xl border text-center font-note text-sm font-bold"
                  style={{
                    borderColor: 'var(--ink-green)',
                    backgroundColor: 'rgba(22, 101, 52, 0.1)',
                    color: 'var(--ink-green)',
                  }}
                >
                  Locked in! Waiting for opponent...
                </div>
                <button
                  type="button"
                  onClick={() => onSetReady(false)}
                  className="w-full py-1.5 rounded-xl border font-note text-xs cursor-pointer"
                  style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-pencil)' }}
                >
                  Cancel Ready &amp; Edit Board
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
