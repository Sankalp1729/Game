import { ALL_CELLS, getAdjacentCells, getColCells, getRowCells } from './coords.js';
import {
  COLS,
  ROWS,
  UNIT_TYPES,
  type BotDifficulty,
  type CellId,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type RowLetter,
  type UnitType,
} from './types.js';

/**
 * Pure hidden-information Bot AI.
 * Operates strictly on `ClientGameView` so it never reads opponent secret cells.
 */
export function chooseBotIntent(
  view: ClientGameView,
  difficulty: BotDifficulty = view.botDifficulty ?? 'tactical',
  rng: () => number = Math.random
): GameIntent {
  const uncalled = ALL_CELLS.filter((c) => !view.roughGrid.calls[c]);
  if (uncalled.length === 0) {
    throw new Error('No uncalled cells left for bot.');
  }

  // 1. Tactical defensive reaction: if opponent just got "Submarine injured" or hit near a submarine,
  // relocate that submarine to safety if Submarine Relocate is available.
  if (difficulty === 'tactical' && view.yourAbilities.submarineRelocate.canUseNow) {
    const relocateIntent = maybeChooseSubmarineRelocate(view, rng);
    if (relocateIntent) return relocateIntent;
  }

  // 2. Occasionally deploy Mine or Decoy on tactical mode
  if (difficulty === 'tactical' && view.turnNumber >= 2) {
    if (view.yourAbilities.mine.canUseNow && rng() < 0.22) {
      const mineIntent = maybeChooseMine(view, rng);
      if (mineIntent) return mineIntent;
    }
    if (view.yourAbilities.decoy.canUseNow && rng() < 0.22) {
      const decoyIntent = maybeChooseDecoy(view, rng);
      if (decoyIntent) return decoyIntent;
    }
    if (view.yourAbilities.tankScan.canUseNow && view.turnNumber >= 3 && rng() < 0.28) {
      return chooseTankScan(view, rng);
    }
  }

  // 3. Otherwise, pick the best target cell to call!
  if (difficulty === 'casual') {
    const weighted = pickWeightedCellCasual(view, uncalled, rng);
    return { type: 'call', cell: weighted };
  }

  const target = chooseBestTacticalCall(view, uncalled, rng);
  return { type: 'call', cell: target };
}

function pickWeightedCellCasual(
  view: ClientGameView,
  uncalled: CellId[],
  rng: () => number
): CellId {
  // Casual still reacts lightly to adjacent injury clues so it feels engaging, with randomness
  const hotCells: CellId[] = [];
  for (const call of Object.values(view.roughGrid.calls)) {
    if (call.injuredTypes.length > 0) {
      for (const n of getAdjacentCells(call.cell)) {
        if (!view.roughGrid.calls[n]) hotCells.push(n);
      }
    }
  }
  if (hotCells.length > 0 && rng() < 0.6) {
    return hotCells[Math.floor(rng() * hotCells.length)];
  }
  return uncalled[Math.floor(rng() * uncalled.length)];
}

function chooseBestTacticalCall(
  view: ClientGameView,
  uncalled: CellId[],
  rng: () => number
): CellId {
  const scores = new Map<CellId, number>();
  for (const c of uncalled) scores.set(c, 1);

  // Track last turn when opponent relocated a submarine (older "Nothing" clues could now hold a relocated sub)
  const lastOppSubRelocateTurn = view.logs.reduce((max, log) => {
    if (log.kind === 'submarine_relocate' && log.actor !== view.you) {
      return Math.max(max, log.turnNumber);
    }
    return max;
  }, 0);

  // Track which opponent unit types still have at least 1 alive
  const aliveTypes = new Set<UnitType>(
    view.opponentRoster.filter((r) => r.alive > 0).map((r) => r.type)
  );

  // Also check bot's own Tank Scan results
  for (const log of view.logs) {
    if (log.kind === 'tank_scan' && log.actor === view.you && log.scanAxis && log.scanTarget !== undefined) {
      const line =
        log.scanAxis === 'row'
          ? getRowCells(log.scanTarget as RowLetter)
          : getColCells(log.scanTarget as ColNumber);
      for (const cell of line) {
        if (!scores.has(cell)) continue;
        if (log.scanDetected) {
          scores.set(cell, scores.get(cell)! + 4);
        } else {
          // Real units aren't on this line (unless submarine relocated after scan)
          if (log.turnNumber > lastOppSubRelocateTurn) {
            scores.set(cell, Math.max(0.1, scores.get(cell)! - 0.8));
          }
        }
      }
    }
  }

  // Eliminate or boost based on every call record
  const eliminated = new Set<CellId>();
  for (const call of Object.values(view.roughGrid.calls)) {
    const neighbors = getAdjacentCells(call.cell);
    const uncalledNeighbors = neighbors.filter((n) => !view.roughGrid.calls[n]);

    if (call.injuredTypes.length === 0) {
      if (call.turnNumber > lastOppSubRelocateTurn) {
        for (const n of uncalledNeighbors) {
          eliminated.add(n);
        }
      }
      continue;
    }

    // Filter injured types to types still alive in opponent's roster (plus decoys can mimic any type,
    // though checking aliveTypes gives strong focus)
    const relevantInjured = call.injuredTypes.filter((t) => aliveTypes.has(t));
    const clueStrength = relevantInjured.length > 0 ? relevantInjured.length : 0.5;

    if (uncalledNeighbors.length > 0) {
      // Narrower neighborhood => much higher certainty!
      const perNeighborBoost = (14 * clueStrength) / Math.sqrt(uncalledNeighbors.length);
      for (const n of uncalledNeighbors) {
        scores.set(n, (scores.get(n) ?? 1) + perNeighborBoost);
      }
    }
  }

  // Apply elimination penalty unless cell also got positive recent injury clues
  for (const cell of eliminated) {
    const current = scores.get(cell) ?? 1;
    if (current <= 6) {
      scores.set(cell, 0.05);
    }
  }

  // Find top-scoring cells (with tiny random tie-breaking so games feel varied)
  let bestScore = -Infinity;
  let topCandidates: CellId[] = [];
  for (const cell of uncalled) {
    const s = scores.get(cell) ?? 1;
    if (s > bestScore + 0.25) {
      bestScore = s;
      topCandidates = [cell];
    } else if (Math.abs(s - bestScore) <= 0.25) {
      topCandidates.push(cell);
    }
  }

  return topCandidates[Math.floor(rng() * topCandidates.length)];
}

function maybeChooseSubmarineRelocate(view: ClientGameView, rng: () => number): GameIntent | null {
  const occupied = new Set<string>();
  for (const u of view.fairGrid.units) occupied.add(u.cell);
  if (view.fairGrid.mine?.active) occupied.add(view.fairGrid.mine.cell);
  if (view.fairGrid.decoy?.active) occupied.add(view.fairGrid.decoy.cell);

  const livingSubs = view.fairGrid.units.filter((u) => u.type === 'submarine' && u.alive);
  if (livingSubs.length === 0) return null;

  // Check if opponent recently called a cell adjacent to one of our submarines
  const threatenedSubs = livingSubs.filter((sub) =>
    getAdjacentCells(sub.cell).some((n) => {
      const incoming = view.fairGrid.incomingCalls[n];
      return incoming && incoming.injuredTypes.includes('submarine');
    })
  );

  const poolSubs = threatenedSubs.length > 0 ? threatenedSubs : rng() < 0.15 ? livingSubs : [];
  for (const sub of poolSubs) {
    const validTargets = getAdjacentCells(sub.cell).filter(
      (c) => !occupied.has(c) && !view.fairGrid.incomingCalls[c]
    );
    if (validTargets.length > 0) {
      const toCell = validTargets[Math.floor(rng() * validTargets.length)];
      return { type: 'submarine_relocate', fromCell: sub.cell, toCell };
    }
  }
  return null;
}

function maybeChooseMine(view: ClientGameView, rng: () => number): GameIntent | null {
  const occupied = new Set<string>();
  for (const u of view.fairGrid.units) occupied.add(u.cell);
  if (view.fairGrid.mine?.active) occupied.add(view.fairGrid.mine.cell);
  if (view.fairGrid.decoy?.active) occupied.add(view.fairGrid.decoy.cell);

  const valid = ALL_CELLS.filter((c) => !occupied.has(c) && !view.fairGrid.incomingCalls[c]);
  if (valid.length === 0) return null;
  const cell = valid[Math.floor(rng() * valid.length)];
  return { type: 'place_mine', cell };
}

function maybeChooseDecoy(view: ClientGameView, rng: () => number): GameIntent | null {
  const occupied = new Set<string>();
  for (const u of view.fairGrid.units) occupied.add(u.cell);
  if (view.fairGrid.mine?.active) occupied.add(view.fairGrid.mine.cell);
  if (view.fairGrid.decoy?.active) occupied.add(view.fairGrid.decoy.cell);

  const valid = ALL_CELLS.filter((c) => {
    if (occupied.has(c) || view.fairGrid.incomingCalls[c]) return false;
    return getAdjacentCells(c).every((n) => !view.fairGrid.incomingCalls[n]);
  });
  if (valid.length === 0) return null;

  // Prefer mimicking a unit type bot still has alive
  const aliveOwnTypes = UNIT_TYPES.filter((t) =>
    view.yourRoster.some((u) => u.type === t && u.alive)
  );
  const fakePool = aliveOwnTypes.length > 0 ? aliveOwnTypes : [...UNIT_TYPES];
  const fakeType = fakePool[Math.floor(rng() * fakePool.length)];
  const cell = valid[Math.floor(rng() * valid.length)];
  return { type: 'place_decoy', cell, fakeType };
}

function chooseTankScan(view: ClientGameView, rng: () => number): GameIntent {
  // Prefer the row or col with the most uncalled cells that hasn't been scanned yet
  const scannedRows = new Set<RowLetter>();
  const scannedCols = new Set<ColNumber>();
  for (const log of view.logs) {
    if (log.kind === 'tank_scan' && log.actor === view.you && log.scanTarget !== undefined) {
      if (log.scanAxis === 'row') scannedRows.add(log.scanTarget as RowLetter);
      else if (log.scanAxis === 'col') scannedCols.add(log.scanTarget as ColNumber);
    }
  }

  let bestOptions: { axis: 'row' | 'col'; target: RowLetter | ColNumber; score: number }[] = [];
  for (const r of ROWS) {
    if (scannedRows.has(r)) continue;
    const uncalledCount = getRowCells(r).filter((c) => !view.roughGrid.calls[c]).length;
    bestOptions.push({ axis: 'row', target: r, score: uncalledCount });
  }
  for (const c of COLS) {
    if (scannedCols.has(c)) continue;
    const uncalledCount = getColCells(c).filter((cell) => !view.roughGrid.calls[cell]).length;
    bestOptions.push({ axis: 'col', target: c, score: uncalledCount });
  }

  bestOptions.sort((a, b) => b.score - a.score);
  const topSlice = bestOptions.slice(0, Math.min(4, bestOptions.length));
  const pick = topSlice[Math.floor(rng() * topSlice.length)] ?? {
    axis: 'row' as const,
    target: 'E' as RowLetter,
  };
  return { type: 'tank_scan', axis: pick.axis, target: pick.target };
}

