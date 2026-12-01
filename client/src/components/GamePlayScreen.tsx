import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ALL_CELLS,
  COLS,
  ROWS,
  UNIT_META,
  UNIT_TYPES,
  getAdjacentCells,
  getColCells,
  getRowCells,
  type CellId,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type RowLetter,
  type UnitType,
} from '@injured-destroyed/shared';
import type { GameNotice } from '../hooks/useGameSocket';
import { loadRoughNotes, saveRoughNotes } from '../utils/storage';
import {
  applyInjuredNeighborsShortcut,
  applyNoteToCells,
  applyNothingNeighborsShortcut,
  applySubmarineRelocationToNotes,
  clearNotesOnCells,
  getLatestOpponentRelocateTurn,
  type ClientNotesMap,
  type ManualNoteKind,
} from '../utils/notes';
import { soundEngine } from '../utils/sound';
import { NotebookGrid, type PersistentScanOverlay } from './NotebookGrid';
import { NotesPopover } from './NotesPopover';
import { ActionBar, type AbilityMode } from './AbilityBar';
import { CallLogMargin } from './CallLogMargin';
import { UnitIcon } from './UnitIcons';
import type { StampDisplay } from './ResultStampOverlay';

interface GamePlayScreenProps {
  view: ClientGameView;
  notice: GameNotice | null;
  onSendIntent: (intent: GameIntent) => Promise<{ ok: boolean; error?: string }>;
  onMineSkippedBanner: (active: boolean) => void;
  onShowToast: (message: string) => void;
}

const DEFAULT_PAGE_TITLE = 'Injured & Destroyed — Tactical Notebook Deduction Game';

export function GamePlayScreen({
  view,
  notice,
  onSendIntent,
  onMineSkippedBanner,
  onShowToast,
}: GamePlayScreenProps) {
  const isMyTurn = view.phase === 'playing' && view.currentTurn === view.you;

  const [selectedCells, setSelectedCells] = useState<CellId[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [abilityMode, setAbilityMode] = useState<AbilityMode>({ kind: 'none' });
  const [scanPendingTarget, setScanPendingTarget] = useState<{
    axis: 'row' | 'col';
    target: RowLetter | ColNumber;
  } | null>(null);
  const [activeScans, setActiveScans] = useState<PersistentScanOverlay[]>([]);

  const [roughNotes, setRoughNotes] = useState<ClientNotesMap>(() =>
    loadRoughNotes(view.roomCode, view.gameNumber)
  );
  const [undoStack, setUndoStack] = useState<ClientNotesMap[]>([]);

  const [roughStamp, setRoughStamp] = useState<StampDisplay | null>(null);
  const [fairStamp, setFairStamp] = useState<StampDisplay | null>(null);
  const [yourTurnFlash, setYourTurnFlash] = useState(false);
  const [shakeScreen, setShakeScreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actedThisTurn, setActedThisTurn] = useState(false);

  const seenLogIdsRef = useRef<Set<string>>(new Set(view.logs.map((l) => l.id)));
  const prevIsMyTurnRef = useRef<boolean>(isMyTurn);

  // Reload notes & transient overlays if room or rematch gameNumber changes
  useEffect(() => {
    setRoughNotes(loadRoughNotes(view.roomCode, view.gameNumber));
    setUndoStack([]);
    seenLogIdsRef.current = new Set(view.logs.map((l) => l.id));
    setSelectedCells([]);
    setNotesOpen(false);
    setAbilityMode({ kind: 'none' });
    setScanPendingTarget(null);
    setActiveScans([]);
    setRoughStamp(null);
    setFairStamp(null);
    onMineSkippedBanner(false);
  }, [view.roomCode, view.gameNumber, onMineSkippedBanner]);

  // Persist rough notes
  useEffect(() => {
    saveRoughNotes(view.roomCode, view.gameNumber, roughNotes);
  }, [view.roomCode, view.gameNumber, roughNotes]);

  // Turn transition indicator: chime + brief center flash + browser tab title
  useEffect(() => {
    const prev = prevIsMyTurnRef.current;
    prevIsMyTurnRef.current = isMyTurn;

    if (!prev && isMyTurn && view.phase === 'playing') {
      setActedThisTurn(false);
      soundEngine.playChime();
      setYourTurnFlash(true);
      const t = window.setTimeout(() => setYourTurnFlash(false), 1250);
      return () => window.clearTimeout(t);
    }
    if (!isMyTurn) {
      setActedThisTurn(false);
      setAbilityMode({ kind: 'none' });
      setScanPendingTarget(null);
    }
  }, [isMyTurn, view.phase]);

  // Update browser tab title while waiting on me to act
  useEffect(() => {
    if (view.phase === 'playing' && isMyTurn && !actedThisTurn) {
      document.title = 'Your turn! - Injured & Destroyed';
    } else {
      document.title = DEFAULT_PAGE_TITLE;
    }
    return () => {
      document.title = DEFAULT_PAGE_TITLE;
    };
  }, [isMyTurn, actedThisTurn, view.phase]);

  // Reset pending scan confirmation when leaving scan mode
  useEffect(() => {
    if (abilityMode.kind !== 'tank_scan') {
      setScanPendingTarget(null);
    }
  }, [abilityMode.kind]);

  const latestOppRelocateTurn = useMemo(
    () => getLatestOpponentRelocateTurn(view.logs, view.you),
    [view.logs, view.you]
  );

  // React to incoming server log events (stamps, sounds, mine skip, relocate clue wipe, tank scan brackets)
  useEffect(() => {
    const newEntries = view.logs.filter((l) => !seenLogIdsRef.current.has(l.id));
    if (newEntries.length === 0) return;

    for (const entry of newEntries) {
      seenLogIdsRef.current.add(entry.id);
    }

    // 1. Check for mine skip affecting ME
    if (newEntries.some((e) => e.kind === 'turn_skipped' && e.actor === view.you)) {
      onMineSkippedBanner(true);
      const t = window.setTimeout(() => onMineSkippedBanner(false), 4500);
      return () => window.clearTimeout(t);
    }

    // 2. Check if opponent relocated a Submarine
    const oppRelocated = newEntries.some(
      (e) => e.kind === 'submarine_relocate' && e.actor !== view.you
    );
    if (oppRelocated) {
      soundEngine.playSonarPing();
      setRoughNotes((prev) => applySubmarineRelocationToNotes(prev).next);
      onShowToast(
        "Opponent's submarine moved: submarine clues erased, some 'Empty' notes may be outdated."
      );
    }

    // 3. Check newest call or my tank_scan for prominent over-board result stamp
    const latestEvent = newEntries.find((e) => e.kind === 'call' || e.kind === 'tank_scan');
    if (!latestEvent) return;

    if (latestEvent.kind === 'call') {
      const isMine = latestEvent.actor === view.you;
      const actorPhrase = isMine ? 'You called' : 'Opponent called';
      const injuredLabels = (latestEvent.injuredTypes ?? []).map((t) => UNIT_META[t].label);
      const injuredHeadline = (latestEvent.injuredTypes ?? [])
        .map((t) => UNIT_META[t].injuredStamp.toUpperCase())
        .join(', ');

      let nextStamp: StampDisplay;
      if (latestEvent.hit === 'unit' && latestEvent.destroyedUnitType) {
        soundEngine.playStampThud(true);
        const uLabel = UNIT_META[latestEvent.destroyedUnitType].label;
        nextStamp = {
          id: latestEvent.id,
          headline: `${uLabel.toUpperCase()} DESTROYED!`,
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: enemy ${uLabel} destroyed!${latestEvent.extraTurn ? ' Go again.' : ''}`
            : `${actorPhrase} ${latestEvent.cell}: your ${uLabel} was destroyed.`,
          variant: 'destroyed',
          extraTurn: latestEvent.extraTurn,
        };
      } else if (latestEvent.hit === 'mine') {
        soundEngine.playExplosion();
        setShakeScreen(true);
        window.setTimeout(() => setShakeScreen(false), 450);
        nextStamp = {
          id: latestEvent.id,
          headline: 'MINE!',
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: you hit a hidden Mine — your next normal turn is skipped.`
            : `${actorPhrase} ${latestEvent.cell}: opponent triggered your hidden Mine!`,
          variant: 'mine',
        };
      } else if (latestEvent.hit === 'decoy') {
        soundEngine.playStampThud(false);
        nextStamp = {
          id: latestEvent.id,
          headline: 'DECOY!',
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: fake Decoy exposed — not a real unit.`
            : `${actorPhrase} ${latestEvent.cell}: opponent hit your Decoy!`,
          variant: 'decoy',
        };
      } else if (injuredLabels.length > 0) {
        soundEngine.playStampThud(false);
        const firstType = latestEvent.injuredTypes![0];
        const firstLabel = UNIT_META[firstType].label;
        const multiSuffix =
          injuredLabels.length > 1
            ? `${injuredLabels.join(', ')} are next to it.`
            : isMine
              ? `an enemy ${firstLabel} is next to it.`
              : `one of your ${UNIT_META[firstType].pluralLabel} is next to it.`;
        nextStamp = {
          id: latestEvent.id,
          headline: injuredHeadline,
          subline: `${actorPhrase} ${latestEvent.cell}: ${multiSuffix}`,
          variant: 'injured',
        };
      } else {
        soundEngine.playPenScribble();
        nextStamp = {
          id: latestEvent.id,
          headline: 'NOTHING',
          subline: `${actorPhrase} ${latestEvent.cell}: nothing on this cell or touching it.`,
          variant: 'nothing',
        };
      }

      if (isMine) {
        setRoughStamp(nextStamp);
      } else {
        setFairStamp(nextStamp);
      }
    } else if (latestEvent.kind === 'tank_scan' && latestEvent.actor === view.you) {
      soundEngine.playSonarPing();
      if (latestEvent.scanAxis && latestEvent.scanTarget !== undefined) {
        const axis = latestEvent.scanAxis;
        const target = latestEvent.scanTarget;
        const detected = Boolean(latestEvent.scanDetected);
        setActiveScans((prev) => [
          ...prev,
          { id: latestEvent.id, axis, target, detected },
        ]);
        const targetText = axis === 'row' ? `Row ${target}` : `Column ${target}`;
        setRoughStamp({
          id: latestEvent.id,
          headline: detected ? 'SOMETHING HERE' : 'NOTHING HERE',
          subline: `Tank Scan on ${targetText}: ${
            detected ? 'at least one living enemy unit is here.' : 'no living real units here.'
          }`,
          variant: 'scan',
        });
      }
    }
  }, [view.logs, view.you, onMineSkippedBanner, onShowToast]);

  // Notice fallback if relocate notice arrives before/without log check
  useEffect(() => {
    if (notice?.clearSubmarineNotes) {
      setRoughNotes((prev) => applySubmarineRelocationToNotes(prev).next);
    }
  }, [notice]);

  // Auto-dismiss over-board stamps after ~2 seconds
  useEffect(() => {
    if (!roughStamp) return;
    const t = window.setTimeout(() => setRoughStamp(null), 2200);
    return () => window.clearTimeout(t);
  }, [roughStamp]);

  useEffect(() => {
    if (!fairStamp) return;
    const t = window.setTimeout(() => setFairStamp(null), 2200);
    return () => window.clearTimeout(t);
  }, [fairStamp]);

  // Note mutation with Undo snapshot recording
  const mutateNotesWithUndo = useCallback((computeNext: (prev: ClientNotesMap) => ClientNotesMap) => {
    setRoughNotes((prev) => {
      const next = computeNext(prev);
      if (next === prev) return prev;
      setUndoStack((stack) => [...stack.slice(-39), prev]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setRoughNotes(previous);
      soundEngine.playPenScribble();
      return stack.slice(0, -1);
    });
  }, []);

  // Global keyboard shortcuts: Esc (cancel/clear), Ctrl/Cmd+Z (undo notes), N (toggle notes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === 'Escape') {
        if (notesOpen) {
          setNotesOpen(false);
          return;
        }
        if (scanPendingTarget) {
          setScanPendingTarget(null);
          return;
        }
        if (abilityMode.kind !== 'none') {
          setAbilityMode({ kind: 'none' });
          return;
        }
        if (selectedCells.length > 0) {
          setSelectedCells([]);
        }
        return;
      }

      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (selectedCells.length === 0) {
          setSelectedCells(['A1']);
          setNotesOpen(true);
        } else {
          setNotesOpen((o) => !o);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, notesOpen, scanPendingTarget, abilityMode.kind, selectedCells.length]);

  // Valid highlighted cells on Fair Grid during Fair-Grid abilities
  const fairHighlightedCells = useMemo(() => {
    const occupied = new Set<string>();
    for (const u of view.fairGrid.units) occupied.add(u.cell);
    if (view.fairGrid.mine?.active) occupied.add(view.fairGrid.mine.cell);
    if (view.fairGrid.decoy?.active) occupied.add(view.fairGrid.decoy.cell);

    const calledByOpp = view.fairGrid.incomingCalls;

    if (abilityMode.kind === 'submarine_relocate') {
      if (!abilityMode.selectedSubCell) {
        return new Set<CellId>(
          view.fairGrid.units
            .filter((u) => u.type === 'submarine' && u.alive)
            .map((u) => u.cell)
        );
      }
      return new Set<CellId>(
        getAdjacentCells(abilityMode.selectedSubCell).filter(
          (cell) => !occupied.has(cell) && !calledByOpp[cell]
        )
      );
    }

    if (abilityMode.kind === 'place_mine') {
      return new Set<CellId>(
        ALL_CELLS.filter((cell) => !occupied.has(cell) && !calledByOpp[cell])
      );
    }

    if (abilityMode.kind === 'place_decoy') {
      return new Set<CellId>(
        ALL_CELLS.filter((cell) => {
          if (occupied.has(cell) || calledByOpp[cell]) return false;
          return getAdjacentCells(cell).every((n) => !calledByOpp[n]);
        })
      );
    }

    return undefined;
  }, [abilityMode, view.fairGrid]);

  // Dispatch intents cleanly and clear tab attention indicator
  const dispatchGameIntent = async (intent: GameIntent) => {
    setSubmitting(true);
    setActedThisTurn(true);
    try {
      const res = await onSendIntent(intent);
      if (!res.ok) setActedThisTurn(false);
      return res;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCallSelected = async () => {
    if (
      !isMyTurn ||
      abilityMode.kind !== 'none' ||
      selectedCells.length !== 1 ||
      submitting
    ) {
      return;
    }
    const cell = selectedCells[0];
    if (view.roughGrid.calls[cell]) return;
    onMineSkippedBanner(false);
    const res = await dispatchGameIntent({ type: 'call', cell });
    if (res.ok) {
      setSelectedCells([]);
      setNotesOpen(false);
    }
  };

  const handleFairGridClick = async (cell: CellId) => {
    if (!isMyTurn || submitting) return;

    if (abilityMode.kind === 'submarine_relocate') {
      const livingSub = view.fairGrid.units.find(
        (u) => u.cell === cell && u.type === 'submarine' && u.alive
      );
      if (livingSub && !abilityMode.selectedSubCell) {
        setAbilityMode({ kind: 'submarine_relocate', selectedSubCell: cell });
        soundEngine.playPenScribble();
        return;
      }
      if (abilityMode.selectedSubCell === cell) {
        setAbilityMode({ kind: 'submarine_relocate', selectedSubCell: null });
        return;
      }
      if (abilityMode.selectedSubCell && fairHighlightedCells?.has(cell)) {
        const res = await dispatchGameIntent({
          type: 'submarine_relocate',
          fromCell: abilityMode.selectedSubCell,
          toCell: cell,
        });
        if (res.ok) setAbilityMode({ kind: 'none' });
      }
      return;
    }

    if (abilityMode.kind === 'place_mine' && fairHighlightedCells?.has(cell)) {
      const res = await dispatchGameIntent({ type: 'place_mine', cell });
      if (res.ok) {
        soundEngine.playPenScribble();
        setAbilityMode({ kind: 'none' });
      }
      return;
    }

    if (abilityMode.kind === 'place_decoy' && fairHighlightedCells?.has(cell)) {
      setAbilityMode({ kind: 'place_decoy', pendingCell: cell });
      soundEngine.playPenScribble();
    }
  };

  const handleConfirmDecoyType = async (fakeType: UnitType) => {
    if (abilityMode.kind !== 'place_decoy' || !abilityMode.pendingCell || submitting) return;
    const res = await dispatchGameIntent({
      type: 'place_decoy',
      cell: abilityMode.pendingCell,
      fakeType,
    });
    if (res.ok) {
      soundEngine.playPenScribble();
      setAbilityMode({ kind: 'none' });
    }
  };

  const handleConfirmScan = async () => {
    if (!isMyTurn || abilityMode.kind !== 'tank_scan' || !scanPendingTarget || submitting) return;
    const res = await dispatchGameIntent({
      type: 'tank_scan',
      axis: scanPendingTarget.axis,
      target: scanPendingTarget.target,
    });
    if (res.ok) {
      setScanPendingTarget(null);
      setAbilityMode({ kind: 'none' });
    }
  };

  // Context-sensitive instruction hint above Bottom Bar
  const contextHint = useMemo(() => {
    if (abilityMode.kind === 'tank_scan') {
      return scanPendingTarget
        ? `Confirm Tank Scan for ${
            scanPendingTarget.axis === 'row' ? `Row ${scanPendingTarget.target}` : `Column ${scanPendingTarget.target}`
          } or press Esc to cancel.`
        : 'Click a column number or a row letter to scan it. Esc to cancel.';
    }
    if (abilityMode.kind === 'submarine_relocate') {
      return abilityMode.selectedSubCell
        ? `Submarine at ${abilityMode.selectedSubCell} chosen — click a glowing green neighbour on Fair Grid (Esc to cancel).`
        : 'Click one of your living Submarines on the Fair Grid to see safe moves (Esc to cancel).';
    }
    if (abilityMode.kind === 'place_mine') {
      return 'Click any glowing green empty, uncalled cell on the Fair Grid to hide your Mine (Esc to cancel).';
    }
    if (abilityMode.kind === 'place_decoy') {
      return abilityMode.pendingCell
        ? `Pick which unit your Decoy at ${abilityMode.pendingCell} pretends to be.`
        : 'Click any glowing green cell (where it and all 8 neighbours are uncalled) on the Fair Grid (Esc to cancel).';
    }
    if (selectedCells.length > 1) {
      return `${selectedCells.length} cells selected — apply a pencil note, or click one cell to attack (Esc clears).`;
    }
    if (!isMyTurn) {
      return view.pendingMineSkip.you
        ? 'Waiting for opponent — remember your next normal turn will be skipped by a Mine.'
        : 'Waiting for the opponent — you can still click, drag, or right-click Rough Grid cells to jot notes.';
    }
    if (view.pendingMineSkip.you) {
      return 'Mine skip pending: pick an uncalled cell on the Rough Grid to attack before your skip triggers.';
    }
    const latestMyCall = view.logs.find((l) => l.kind === 'call' && l.actor === view.you);
    if (
      latestMyCall?.cell &&
      latestMyCall.injuredTypes &&
      latestMyCall.injuredTypes.length > 0 &&
      latestMyCall.turnNumber >= latestOppRelocateTurn
    ) {
      const firstLabel = UNIT_META[latestMyCall.injuredTypes[0]].label;
      return `${firstLabel} injured at ${latestMyCall.cell}! A ${firstLabel} is touching it — try its neighbours or press N for shortcuts.`;
    }
    return 'Pick any cell on the Rough Grid to attack (Shift/drag selects multiple cells for notes, right-click or N opens notes).';
  }, [abilityMode, scanPendingTarget, selectedCells.length, isMyTurn, view.pendingMineSkip.you, view.logs, view.you, latestOppRelocateTurn]);

  const latestCallEntry = view.logs.find((l) => l.kind === 'call');
  const latestCalledRough =
    latestCallEntry && latestCallEntry.actor === view.you ? latestCallEntry.cell ?? null : null;
  const latestCalledFair =
    latestCallEntry && latestCallEntry.actor !== view.you ? latestCallEntry.cell ?? null : null;

  return (
    <motion.div
      animate={shakeScreen ? { x: [0, -7, 7, -5, 5, -2, 2, 0] } : { x: 0 }}
      transition={{ duration: 0.4 }}
      className="relative h-full min-h-0 flex flex-col overflow-hidden"
    >
      {/* Brief center-screen "Your turn!" flash toast */}
      <AnimatePresence>
        {yourTurnFlash && (
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
          >
            <div
              className="px-7 py-3 rounded-2xl border-2 shadow-2xl font-hand text-4xl font-bold"
              style={{
                backgroundColor: 'var(--paper-card)',
                borderColor: 'var(--ink-green)',
                color: 'var(--ink-blue)',
              }}
            >
              Your turn!
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MIDDLE ZONE: Rough Grid (larger left) + Fair Grid (smaller right) + Call Log (~260px) */}
      <div className="flex-1 min-h-0 max-w-[1600px] w-full mx-auto px-3 sm:pl-11 sm:pr-4 py-1.5 flex gap-2.5 items-stretch overflow-hidden">
        {/* Rough Grid (Enemy Waters — Primary Attack Board) */}
        <div className="relative flex-[1.15] min-w-0 min-h-0 h-full">
          <NotebookGrid
            title="Rough Grid — Enemy Waters"
            subtitle="Click a cell to attack • Drag / Shift+click for notes"
            mode="rough"
            heightReservePx={285}
            activeGlow={
              isMyTurn ? (view.isExtraTurn ? 'gold' : 'attack') : null
            }
            calls={view.roughGrid.calls}
            roughNotes={roughNotes}
            latestOppRelocateTurn={latestOppRelocateTurn}
            selectedCells={selectedCells}
            isScanMode={abilityMode.kind === 'tank_scan'}
            scanPendingTarget={scanPendingTarget}
            activeScans={activeScans}
            onHeaderClick={(axis, target, shiftKey) => {
              if (abilityMode.kind === 'tank_scan') {
                setScanPendingTarget({ axis, target });
                return;
              }
              if (shiftKey) {
                const cells = axis === 'row' ? getRowCells(target as RowLetter) : getColCells(target as ColNumber);
                setSelectedCells(cells);
                setNotesOpen(true);
              }
            }}
            onConfirmScan={handleConfirmScan}
            onCancelScanPending={() => setScanPendingTarget(null)}
            onCancelScanMode={() => {
              setScanPendingTarget(null);
              setAbilityMode({ kind: 'none' });
            }}
            onDismissScanResult={(id) =>
              setActiveScans((prev) => prev.filter((item) => item.id !== id))
            }
            onSelectCells={(cells, openNotes) => {
              setSelectedCells(cells);
              if (openNotes || cells.length > 1) {
                setNotesOpen(true);
              } else {
                // Keep notes panel closed on single plain click unless explicitly toggled
                setNotesOpen(false);
              }
            }}
            onToggleCellSelection={(cell, openNotes) => {
              setSelectedCells((prev) => {
                const exists = prev.includes(cell);
                const next = exists ? prev.filter((c) => c !== cell) : [...prev, cell];
                if (openNotes && next.length > 1) setNotesOpen(true);
                else if (next.length <= 1 && exists) setNotesOpen(false);
                return next;
              });
            }}
            onOpenNotesForCell={(cell) => {
              setSelectedCells((prev) => (prev.includes(cell) ? prev : [cell]));
              setNotesOpen(true);
            }}
            onClearSelection={() => {
              setSelectedCells([]);
              setNotesOpen(false);
            }}
            lastCalledCell={latestCalledRough}
            boardStamp={roughStamp}
            onDismissBoardStamp={() => setRoughStamp(null)}
            showLegend
          />

          {/* Floating Notes Popover inside Rough Grid container (never causes page scroll) */}
          <div className="absolute top-10 right-3 z-30">
            <NotesPopover
              open={notesOpen && abilityMode.kind !== 'tank_scan'}
              selectedCells={selectedCells}
              calls={view.roughGrid.calls}
              notes={roughNotes}
              latestOppRelocateTurn={latestOppRelocateTurn}
              canUndo={undoStack.length > 0}
              onApplyNote={(kind: ManualNoteKind) => {
                mutateNotesWithUndo((prev) =>
                  applyNoteToCells(prev, selectedCells, kind, view.roughGrid.calls)
                );
                soundEngine.playPenScribble();
              }}
              onClearNotes={() => {
                mutateNotesWithUndo((prev) => clearNotesOnCells(prev, selectedCells));
                soundEngine.playPenScribble();
              }}
              onUndo={handleUndo}
              onShortcutNothing={(centerCell) => {
                mutateNotesWithUndo(
                  (prev) => applyNothingNeighborsShortcut(prev, centerCell, view.roughGrid.calls).next
                );
                soundEngine.playPenScribble();
              }}
              onShortcutInjured={(centerCell, unitType) => {
                mutateNotesWithUndo(
                  (prev) =>
                    applyInjuredNeighborsShortcut(prev, centerCell, unitType, view.roughGrid.calls).next
                );
                soundEngine.playPenScribble();
              }}
              onClose={() => setNotesOpen(false)}
            />
          </div>
        </div>

        {/* Fair Grid (My Defence — smaller right board) */}
        <div className="relative flex-1 min-w-0 min-h-0 h-full">
          <NotebookGrid
            title="Fair Grid — Your Defence"
            subtitle="Your 8 units & traps"
            mode="fair"
            heightReservePx={305}
            maxBoardWidthPx={560}
            isSmallCellVariant
            activeGlow={!isMyTurn ? 'defend' : null}
            units={view.fairGrid.units}
            mine={view.fairGrid.mine}
            decoy={view.fairGrid.decoy}
            calls={view.fairGrid.incomingCalls}
            selectedCells={
              abilityMode.kind === 'submarine_relocate' && abilityMode.selectedSubCell
                ? [abilityMode.selectedSubCell]
                : abilityMode.kind === 'place_decoy' && abilityMode.pendingCell
                  ? [abilityMode.pendingCell]
                  : []
            }
            highlightedCells={fairHighlightedCells}
            dimInvalidCells={
              abilityMode.kind === 'submarine_relocate' ||
              abilityMode.kind === 'place_mine' ||
              abilityMode.kind === 'place_decoy'
            }
            onCellClick={handleFairGridClick}
            lastCalledCell={latestCalledFair}
            boardStamp={fairStamp}
            onDismissBoardStamp={() => setFairStamp(null)}
          />

          {/* Decoy Unit-Type Popover (shown directly on click during Decoy mode) */}
          {abilityMode.kind === 'place_decoy' && abilityMode.pendingCell && (
            <div
              data-testid="decoy-popover"
              role="dialog"
              aria-label="Choose decoy disguise"
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 rounded-xl p-4"
            >
              <div
                className="notebook-card rounded-xl p-4 border-2 shadow-2xl max-w-xs w-full space-y-3"
                style={{ borderColor: 'var(--ink-amber)' }}
              >
                <div className="space-y-0.5">
                  <div className="font-hand text-2xl font-bold leading-none" style={{ color: 'var(--ink-amber)' }}>
                    Decoy at {abilityMode.pendingCell}
                  </div>
                  <p className="font-note text-xs opacity-80">
                    Which unit type should this Decoy pretend to be?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {UNIT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      data-testid={`decoy-choose-${t}`}
                      disabled={submitting}
                      onClick={() => handleConfirmDecoyType(t)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border font-note text-sm font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
                      style={{ borderColor: 'var(--paper-border)' }}
                    >
                      <UnitIcon type={t} className="w-4 h-4" style={{ color: 'var(--ink-amber)' }} />
                      <span>{UNIT_META[t].label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setAbilityMode({ kind: 'place_decoy', pendingCell: null })}
                  className="w-full py-1.5 rounded-lg border font-note text-xs font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
                  style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-pencil)' }}
                >
                  Pick a different cell
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Call Log Panel (~260px wide, last 5 events + Full history drawer) */}
        <CallLogMargin logs={view.logs} you={view.you} />
      </div>

      {/* BOTTOM ZONE (~80px fixed height): Context hint + Call it! + Abilities */}
      <ActionBar
        view={view}
        isMyTurn={isMyTurn}
        selectedCells={selectedCells}
        notesOpen={notesOpen}
        abilityMode={abilityMode}
        submitting={submitting}
        contextHint={contextHint}
        onCallSelected={handleCallSelected}
        onToggleNotes={() => {
          if (selectedCells.length === 0) {
            setSelectedCells(['A1']);
            setNotesOpen(true);
          } else {
            setNotesOpen((o) => !o);
          }
        }}
        onChangeAbilityMode={setAbilityMode}
      />
    </motion.div>
  );
}
