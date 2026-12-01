import {
  ALL_CELLS,
  areAdjacent,
  getAdjacentCells,
  getColCells,
  getRowCells,
  isValidCell,
  isValidColNumber,
  isValidRowLetter,
} from './coords.js';
import {
  DEFAULT_ROOM_SETTINGS,
  TOTAL_UNITS_PER_PLAYER,
  UNIT_META,
  UNIT_ROSTER_COUNTS,
  UNIT_TYPES,
  type BoardUnit,
  type BotDifficulty,
  type CalledCellRecord,
  type ClientAbilityAvailability,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type GameState,
  type PlayerIndex,
  type PlayerState,
  type PublicLogEntry,
  type ReplayBoardSnapshot,
  type ReplayFrame,
  type RoomSettings,
  type RowLetter,
  type RuleResult,
  type UnitPlacementInput,
  type UnitType,
  type UnitTypeRosterSummary,
  type CellId,
} from './types.js';

export function oppositePlayer(index: PlayerIndex): PlayerIndex {
  return index === 0 ? 1 : 0;
}

export function createEmptyPlayerState(index: PlayerIndex, connected = true): PlayerState {
  return {
    index,
    connected,
    ready: false,
    wantsRematch: false,
    units: [],
    mine: null,
    decoy: null,
    calledOpponentCells: {},
    usedAbilities: {
      submarineRelocate: false,
      tankScan: false,
      mine: false,
      decoy: false,
    },
    pendingMineSkip: false,
  };
}

export function sanitizeRoomSettings(input?: Partial<RoomSettings>): RoomSettings {
  return {
    submarineRelocate: input?.submarineRelocate ?? DEFAULT_ROOM_SETTINGS.submarineRelocate,
    tankScan: input?.tankScan ?? DEFAULT_ROOM_SETTINGS.tankScan,
    mine: input?.mine ?? DEFAULT_ROOM_SETTINGS.mine,
    decoy: input?.decoy ?? DEFAULT_ROOM_SETTINGS.decoy,
    turnTimerSeconds: input?.turnTimerSeconds === 30 ? 30 : 0,
  };
}

export function createInitialGameState(
  roomCode: string,
  settings?: Partial<RoomSettings>,
  startingPlayer: PlayerIndex = 0,
  options?: { isBotMatch?: boolean; botDifficulty?: BotDifficulty }
): GameState {
  return {
    roomCode,
    gameNumber: 1,
    phase: 'lobby',
    settings: sanitizeRoomSettings(settings),
    isBotMatch: Boolean(options?.isBotMatch),
    botDifficulty: options?.botDifficulty === 'casual' ? 'casual' : 'tactical',
    players: [createEmptyPlayerState(0, true), null],
    currentTurn: startingPlayer,
    startingPlayer,
    isExtraTurn: false,
    turnNumber: 1,
    winner: null,
    turnDeadline: null,
    logs: [],
    replayInitialBoards: null,
    replayFrames: [],
  };
}

export function joinSecondPlayer(state: GameState): GameState {
  if (state.players[1] !== null) return state;
  const next = cloneState(state);
  next.players[1] = createEmptyPlayerState(1, true);
  next.phase = 'setup';
  return next;
}

export function validatePlacements(
  placements: UnitPlacementInput[]
): { ok: true; units: BoardUnit[] } | { ok: false; error: string } {
  if (!Array.isArray(placements) || placements.length !== TOTAL_UNITS_PER_PLAYER) {
    return { ok: false, error: `You must place exactly ${TOTAL_UNITS_PER_PLAYER} units.` };
  }

  const seenCells = new Set<string>();
  const counts: Record<UnitType, number> = {
    submarine: 0,
    tank: 0,
    firefighter: 0,
    army: 0,
  };
  const units: BoardUnit[] = [];

  for (const item of placements) {
    if (!item || !UNIT_TYPES.includes(item.type)) {
      return { ok: false, error: 'Invalid unit type in placement.' };
    }
    if (typeof item.cell !== 'string' || !isValidCell(item.cell)) {
      return { ok: false, error: `Invalid cell coordinate: ${String(item?.cell)}.` };
    }
    if (seenCells.has(item.cell)) {
      return { ok: false, error: `Duplicate placement at cell ${item.cell}.` };
    }
    seenCells.add(item.cell);
    counts[item.type] += 1;
    units.push({
      id: `${item.type}-${counts[item.type]}`,
      type: item.type,
      cell: item.cell,
      alive: true,
    });
  }

  for (const unitType of UNIT_TYPES) {
    if (counts[unitType] !== UNIT_ROSTER_COUNTS[unitType]) {
      return {
        ok: false,
        error: `Expected ${UNIT_ROSTER_COUNTS[unitType]} ${UNIT_META[unitType].pluralLabel}, got ${counts[unitType]}.`,
      };
    }
  }

  return { ok: true, units };
}

export function randomizePlacements(rng: () => number = Math.random): UnitPlacementInput[] {
  const pool = [...ALL_CELLS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const placements: UnitPlacementInput[] = [];
  let cursor = 0;
  for (const unitType of UNIT_TYPES) {
    for (let k = 0; k < UNIT_ROSTER_COUNTS[unitType]; k++) {
      placements.push({ type: unitType, cell: pool[cursor++] });
    }
  }
  return placements;
}

export function placeUnits(
  state: GameState,
  playerIndex: PlayerIndex,
  placements: UnitPlacementInput[]
): RuleResult {
  if (state.phase !== 'lobby' && state.phase !== 'setup') {
    return { ok: false, error: 'Units can only be placed during setup.' };
  }
  const player = state.players[playerIndex];
  if (!player) {
    return { ok: false, error: 'Player slot is empty.' };
  }
  if (player.ready) {
    return { ok: false, error: 'Unready first before changing unit positions.' };
  }

  const validated = validatePlacements(placements);
  if (!validated.ok) return validated;

  const next = cloneState(state);
  next.players[playerIndex]!.units = validated.units;
  return { ok: true, state: next };
}

export function setPlayerReady(
  state: GameState,
  playerIndex: PlayerIndex,
  ready: boolean,
  now = Date.now()
): RuleResult {
  if (state.phase !== 'lobby' && state.phase !== 'setup') {
    return { ok: false, error: 'Ready state can only be changed during setup.' };
  }
  const player = state.players[playerIndex];
  if (!player) {
    return { ok: false, error: 'Player slot is empty.' };
  }
  if (ready && player.units.length !== TOTAL_UNITS_PER_PLAYER) {
    return { ok: false, error: 'Place all 8 units before readying up.' };
  }

  const next = cloneState(state);
  next.players[playerIndex]!.ready = ready;

  const p0 = next.players[0];
  const p1 = next.players[1];
  if (p0 && p1 && p0.ready && p1.ready) {
    next.phase = 'playing';
    next.currentTurn = next.startingPlayer;
    next.isExtraTurn = false;
    next.turnNumber = 1;
    next.turnDeadline = next.settings.turnTimerSeconds > 0 ? now + next.settings.turnTimerSeconds * 1000 : null;
    next.replayInitialBoards = [snapshotBoard(p0, {}), snapshotBoard(p1, {})];
    next.replayFrames = [];
  }

  return { ok: true, state: next };
}

export function isCellOccupiedByPlayer(player: PlayerState, cell: CellId): boolean {
  if (player.units.some((u) => u.cell === cell)) return true;
  if (player.mine && player.mine.active && player.mine.cell === cell) return true;
  if (player.decoy && player.decoy.active && player.decoy.cell === cell) return true;
  return false;
}

export function canPlaceMineAt(
  player: PlayerState,
  opponent: PlayerState,
  cell: CellId
): { ok: true } | { ok: false; error: string } {
  if (!isValidCell(cell)) {
    return { ok: false, error: 'Invalid target cell.' };
  }
  if (opponent.calledOpponentCells[cell]) {
    return { ok: false, error: 'Mine must be placed on a cell the opponent has not called yet.' };
  }
  if (isCellOccupiedByPlayer(player, cell)) {
    return { ok: false, error: 'Mine must be placed on an empty cell with no unit or trap.' };
  }
  return { ok: true };
}

export function canPlaceDecoyAt(
  player: PlayerState,
  opponent: PlayerState,
  cell: CellId
): { ok: true } | { ok: false; error: string } {
  if (!isValidCell(cell)) {
    return { ok: false, error: 'Invalid target cell.' };
  }
  if (isCellOccupiedByPlayer(player, cell)) {
    return { ok: false, error: 'Decoy must be placed on an empty cell with no unit or trap.' };
  }
  if (opponent.calledOpponentCells[cell]) {
    return { ok: false, error: 'Decoy cell must not have been called by your opponent.' };
  }
  for (const neighbor of getAdjacentCells(cell)) {
    if (opponent.calledOpponentCells[neighbor]) {
      return {
        ok: false,
        error: `Decoy cannot be placed next to already-called cell ${neighbor}.`,
      };
    }
  }
  return { ok: true };
}

export function canRelocateSubmarine(
  player: PlayerState,
  opponent: PlayerState,
  fromCell: CellId,
  toCell: CellId
): { ok: true } | { ok: false; error: string } {
  if (!isValidCell(fromCell) || !isValidCell(toCell)) {
    return { ok: false, error: 'Invalid cell coordinates.' };
  }
  const sub = player.units.find((u) => u.cell === fromCell && u.type === 'submarine' && u.alive);
  if (!sub) {
    return { ok: false, error: 'Selected cell does not contain a living Submarine.' };
  }
  if (!areAdjacent(fromCell, toCell)) {
    return { ok: false, error: 'Submarine may only relocate 1 cell in any of 8 directions.' };
  }
  if (opponent.calledOpponentCells[toCell]) {
    return { ok: false, error: 'Safe-move rule: cannot move to a cell already called by opponent.' };
  }
  if (isCellOccupiedByPlayer(player, toCell)) {
    return { ok: false, error: 'Destination cell already holds a unit or trap.' };
  }
  return { ok: true };
}

export function getValidSubmarineTargets(
  player: PlayerState,
  opponent: PlayerState,
  fromCell: CellId
): CellId[] {
  return getAdjacentCells(fromCell).filter(
    (candidate) => canRelocateSubmarine(player, opponent, fromCell, candidate).ok
  );
}

export function applyIntent(
  state: GameState,
  playerIndex: PlayerIndex,
  intent: GameIntent,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;

  switch (intent.type) {
    case 'call':
      return applyCallCell(state, playerIndex, intent.cell, now);
    case 'submarine_relocate':
      return applySubmarineRelocate(state, playerIndex, intent.fromCell, intent.toCell, now);
    case 'tank_scan':
      return applyTankScan(state, playerIndex, intent.axis, intent.target, now);
    case 'place_mine':
      return applyPlaceMine(state, playerIndex, intent.cell, now);
    case 'place_decoy':
      return applyPlaceDecoy(state, playerIndex, intent.cell, intent.fakeType, now);
    default:
      return { ok: false, error: 'Unknown intent.' };
  }
}

export function applyCallCell(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!isValidCell(cell)) {
    return { ok: false, error: `Invalid cell coordinate: ${cell}` };
  }

  const next = cloneState(state);
  const attacker = next.players[playerIndex]!;
  const defenderIndex = oppositePlayer(playerIndex);
  const defender = next.players[defenderIndex]!;

  if (attacker.calledOpponentCells[cell]) {
    return { ok: false, error: `Cell ${cell} has already been called.` };
  }

  const currentTurnNumber = next.turnNumber;
  let hit: CalledCellRecord['hit'] = 'nothing';
  let destroyedUnitType: UnitType | undefined;
  let extraTurn = false;
  let decoyFakeType: UnitType | undefined;

  // 1. Check live real unit at cell
  const hitUnit = defender.units.find((u) => u.cell === cell && u.alive);
  if (hitUnit) {
    hitUnit.alive = false;
    hitUnit.destroyedTurn = currentTurnNumber;
    hit = 'unit';
    destroyedUnitType = hitUnit.type;
    extraTurn = true;
  } else if (defender.mine && defender.mine.active && defender.mine.cell === cell) {
    // 2. Check active Mine
    defender.mine.active = false;
    defender.mine.triggeredTurn = currentTurnNumber;
    hit = 'mine';
    // Mine triggers skip of next normal turn (boolean flag => no stacking even during extra turn)
    attacker.pendingMineSkip = true;
    extraTurn = false;
  } else if (defender.decoy && defender.decoy.active && defender.decoy.cell === cell) {
    // 3. Check active Decoy
    defender.decoy.active = false;
    defender.decoy.revealedTurn = currentTurnNumber;
    decoyFakeType = defender.decoy.fakeType;
    hit = 'decoy';
    extraTurn = false;
  }

  // 4. "Is anything else injured?" check (8-neighbors: live real units + active decoys; never destroyed units, never mines)
  const injuredSet = new Set<UnitType>();
  for (const neighbor of getAdjacentCells(cell)) {
    const neighborUnit = defender.units.find((u) => u.cell === neighbor && u.alive);
    if (neighborUnit) {
      injuredSet.add(neighborUnit.type);
    }
    if (defender.decoy && defender.decoy.active && defender.decoy.cell === neighbor) {
      injuredSet.add(defender.decoy.fakeType);
    }
  }
  const injuredTypes = UNIT_TYPES.filter((t) => injuredSet.has(t));

  const summaryText = formatCallSummary(hit, destroyedUnitType, injuredTypes);

  const callRecord: CalledCellRecord = {
    cell,
    turnNumber: currentTurnNumber,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredTypes,
    summaryText,
  };
  attacker.calledOpponentCells[cell] = callRecord;

  // Check win condition: all 8 real units of defender destroyed
  const defenderAliveCount = defender.units.filter((u) => u.alive).length;
  if (defenderAliveCount === 0) {
    next.phase = 'finished';
    next.winner = playerIndex;
    next.isExtraTurn = false;
    next.turnDeadline = null;
  }

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'call',
    cell,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredTypes,
    extraTurn: next.phase === 'playing' ? extraTurn : false,
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const replayFrame: ReplayFrame = {
    step: next.replayFrames.length + 1,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'call',
    cell,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredTypes,
    extraTurn: next.phase === 'playing' ? extraTurn : false,
    ...(decoyFakeType ? { decoyFakeType } : {}),
    boards: captureReplayBoards(next),
  };
  next.replayFrames.push(replayFrame);

  if (next.phase === 'finished') {
    const winLog: PublicLogEntry = {
      id: `log-${currentTurnNumber}-win`,
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'game_over',
      timestamp: now,
    };
    next.logs.unshift(winLog);
    return { ok: true, state: next, event: logEntry };
  }

  const skipped = advanceTurn(next, playerIndex, extraTurn, now);
  if (skipped !== undefined) {
    next.replayFrames.push({
      step: next.replayFrames.length + 1,
      turnNumber: currentTurnNumber,
      actor: skipped,
      kind: 'turn_skipped',
      skippedPlayer: skipped,
      boards: captureReplayBoards(next),
    });
  }
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applySubmarineRelocate(
  state: GameState,
  playerIndex: PlayerIndex,
  fromCell: CellId,
  toCell: CellId,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!state.settings.submarineRelocate) {
    return { ok: false, error: 'Submarine Relocate is disabled in this room.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.usedAbilities.submarineRelocate) {
    return { ok: false, error: 'Submarine Relocate has already been used this game.' };
  }

  const valid = canRelocateSubmarine(player, opponent, fromCell, toCell);
  if (!valid.ok) return valid;

  const sub = player.units.find((u) => u.cell === fromCell && u.type === 'submarine' && u.alive)!;
  sub.cell = toCell;
  player.usedAbilities.submarineRelocate = true;

  const currentTurnNumber = next.turnNumber;
  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'submarine_relocate',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'submarine_relocate',
      fromCell,
      toCell,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyTankScan(
  state: GameState,
  playerIndex: PlayerIndex,
  axis: 'row' | 'col',
  target: RowLetter | ColNumber,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!state.settings.tankScan) {
    return { ok: false, error: 'Tank Scan is disabled in this room.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.usedAbilities.tankScan) {
    return { ok: false, error: 'Tank Scan has already been used this game.' };
  }
  if (!player.units.some((u) => u.type === 'tank' && u.alive)) {
    return { ok: false, error: 'Tank Scan requires at least one living Tank.' };
  }

  let lineCells: CellId[];
  if (axis === 'row') {
    if (!isValidRowLetter(target)) {
      return { ok: false, error: `Invalid row target: ${String(target)}` };
    }
    lineCells = getRowCells(target);
  } else if (axis === 'col') {
    if (!isValidColNumber(target)) {
      return { ok: false, error: `Invalid column target: ${String(target)}` };
    }
    lineCells = getColCells(target);
  } else {
    return { ok: false, error: 'Scan axis must be "row" or "col".' };
  }

  const lineSet = new Set<string>(lineCells);
  // Real living units only; decoys and mines excluded!
  const detected = opponent.units.some((u) => u.alive && lineSet.has(u.cell));
  player.usedAbilities.tankScan = true;

  const currentTurnNumber = next.turnNumber;
  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'tank_scan',
    scanAxis: axis,
    scanTarget: target,
    scanDetected: detected,
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'tank_scan',
      scanAxis: axis,
      scanTarget: target,
      scanDetected: detected,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyPlaceMine(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!state.settings.mine) {
    return { ok: false, error: 'Mines are disabled in this room.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.usedAbilities.mine) {
    return { ok: false, error: 'You have already used your Mine this game.' };
  }

  const valid = canPlaceMineAt(player, opponent, cell);
  if (!valid.ok) return valid;

  const currentTurnNumber = next.turnNumber;
  player.mine = {
    cell,
    active: true,
    placedTurn: currentTurnNumber,
  };
  player.usedAbilities.mine = true;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'trap_placed',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'place_mine',
      cell,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyPlaceDecoy(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  fakeType: UnitType,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!state.settings.decoy) {
    return { ok: false, error: 'Decoys are disabled in this room.' };
  }
  if (!UNIT_TYPES.includes(fakeType)) {
    return { ok: false, error: 'Invalid decoy unit type.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.usedAbilities.decoy) {
    return { ok: false, error: 'You have already used your Decoy this game.' };
  }

  const valid = canPlaceDecoyAt(player, opponent, cell);
  if (!valid.ok) return valid;

  const currentTurnNumber = next.turnNumber;
  player.decoy = {
    cell,
    fakeType,
    active: true,
    placedTurn: currentTurnNumber,
  };
  player.usedAbilities.decoy = true;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'trap_placed',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'place_decoy',
      cell,
      decoyFakeType: fakeType,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyTurnTimeout(state: GameState, now = Date.now()): RuleResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Game is not in progress.' };
  }
  const next = cloneState(state);
  const actor = next.currentTurn;
  const currentTurnNumber = next.turnNumber;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor,
    kind: 'turn_timeout',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, actor, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor,
      kind: 'turn_timeout',
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function requestRematch(state: GameState, playerIndex: PlayerIndex): RuleResult {
  if (state.phase !== 'finished') {
    return { ok: false, error: 'Rematch is only available after the game finishes.' };
  }
  const player = state.players[playerIndex];
  if (!player) return { ok: false, error: 'Player slot is empty.' };

  const next = cloneState(state);
  next.players[playerIndex]!.wantsRematch = true;

  const p0 = next.players[0];
  const p1 = next.players[1];
  if (p0 && p1 && p0.wantsRematch && p1.wantsRematch) {
    const nextStarter = oppositePlayer(next.startingPlayer);
    next.gameNumber += 1;
    next.phase = 'setup';
    next.startingPlayer = nextStarter;
    next.currentTurn = nextStarter;
    next.isExtraTurn = false;
    next.turnNumber = 1;
    next.winner = null;
    next.turnDeadline = null;
    next.logs = [];
    next.replayInitialBoards = null;
    next.replayFrames = [];
    next.players = [
      createEmptyPlayerState(0, p0.connected),
      createEmptyPlayerState(1, p1.connected),
    ];
  }

  return { ok: true, state: next };
}

export function projectStateForPlayer(
  state: GameState,
  playerIndex: PlayerIndex,
  now = Date.now()
): ClientGameView {
  const me = state.players[playerIndex];
  if (!me) {
    throw new Error(`Player ${playerIndex} does not exist in room ${state.roomCode}`);
  }
  const oppIndex = oppositePlayer(playerIndex);
  const opponent = state.players[oppIndex];

  const hasLivingSubmarine = me.units.some((u) => u.type === 'submarine' && u.alive);
  const hasLivingTank = me.units.some((u) => u.type === 'tank' && u.alive);
  const isMyTurn = state.phase === 'playing' && state.currentTurn === playerIndex;

  const opponentRoster: UnitTypeRosterSummary[] = UNIT_TYPES.map((type) => {
    const total = UNIT_ROSTER_COUNTS[type];
    const destroyed = opponent
      ? opponent.units.filter((u) => u.type === type && !u.alive).length
      : 0;
    return {
      type,
      total,
      destroyed,
      alive: total - destroyed,
    };
  });

  const canAnyAbilityBase = (enabledByRoom: boolean, used: boolean): string | undefined => {
    if (!enabledByRoom) return 'Disabled in room settings';
    if (used) return 'Already used this game';
    if (state.phase !== 'playing') return 'Available once the game starts';
    if (!isMyTurn) return 'Wait for your turn';
    return undefined;
  };

  const buildAbility = (
    enabledByRoom: boolean,
    used: boolean,
    extraReason?: string
  ): ClientAbilityAvailability => {
    const baseReason = canAnyAbilityBase(enabledByRoom, used);
    const reasonIfDisabled = baseReason ?? extraReason;
    return {
      used,
      enabledByRoom,
      canUseNow: !reasonIfDisabled,
      ...(reasonIfDisabled ? { reasonIfDisabled } : {}),
    };
  };

  return {
    roomCode: state.roomCode,
    gameNumber: state.gameNumber,
    phase: state.phase,
    settings: { ...state.settings },
    isBotMatch: state.isBotMatch,
    botDifficulty: state.botDifficulty,
    you: playerIndex,
    opponentJoined: opponent !== null,
    opponentConnected: opponent?.connected ?? false,
    opponentReady: opponent?.ready ?? false,
    opponentWantsRematch: opponent?.wantsRematch ?? false,
    yourReady: me.ready,
    yourWantsRematch: me.wantsRematch,
    currentTurn: state.currentTurn,
    isExtraTurn: state.isExtraTurn,
    turnNumber: state.turnNumber,
    winner: state.winner,
    turnDeadline: state.turnDeadline,
    serverNow: now,
    fairGrid: {
      units: me.units.map((u) => ({ ...u })),
      mine: me.mine ? { ...me.mine } : null,
      decoy: me.decoy ? { ...me.decoy } : null,
      incomingCalls: opponent ? cloneCallMap(opponent.calledOpponentCells) : {},
    },
    roughGrid: {
      calls: cloneCallMap(me.calledOpponentCells),
    },
    yourRoster: me.units.map((u) => ({ ...u })),
    opponentRoster,
    yourAbilities: {
      submarineRelocate: buildAbility(
        state.settings.submarineRelocate,
        me.usedAbilities.submarineRelocate,
        hasLivingSubmarine ? undefined : 'Requires a living Submarine'
      ),
      tankScan: buildAbility(
        state.settings.tankScan,
        me.usedAbilities.tankScan,
        hasLivingTank ? undefined : 'Requires a living Tank'
      ),
      mine: buildAbility(state.settings.mine, me.usedAbilities.mine),
      decoy: buildAbility(state.settings.decoy, me.usedAbilities.decoy),
    },
    pendingMineSkip: {
      you: me.pendingMineSkip,
      opponent: opponent?.pendingMineSkip ?? false,
    },
    logs: state.logs.map((l) => ({
      ...l,
      ...(l.injuredTypes ? { injuredTypes: [...l.injuredTypes] } : {}),
    })),
    replay:
      state.phase === 'finished' && state.replayInitialBoards
        ? {
            initialBoards: [
              cloneSnapshot(state.replayInitialBoards[0]),
              cloneSnapshot(state.replayInitialBoards[1]),
            ],
            frames: state.replayFrames.map((f) => ({
              ...f,
              ...(f.injuredTypes ? { injuredTypes: [...f.injuredTypes] } : {}),
              boards: [cloneSnapshot(f.boards[0]), cloneSnapshot(f.boards[1])],
            })),
          }
        : null,
  };
}

export function formatCallSummary(
  hit: CalledCellRecord['hit'],
  destroyedUnitType: UnitType | undefined,
  injuredTypes: UnitType[]
): string {
  const injuredPhrase =
    injuredTypes.length > 0
      ? injuredTypes.map((t) => UNIT_META[t].injuredStamp).join(', ')
      : '';

  if (hit === 'unit' && destroyedUnitType) {
    const base = `${UNIT_META[destroyedUnitType].label} destroyed`;
    return injuredPhrase ? `${base}! ${injuredPhrase}` : `${base}!`;
  }
  if (hit === 'mine') {
    return injuredPhrase ? `Mine! ${injuredPhrase}` : 'Mine!';
  }
  if (hit === 'decoy') {
    return injuredPhrase ? `Decoy! ${injuredPhrase}` : 'Decoy!';
  }
  return injuredPhrase || 'Nothing';
}

function assertActiveTurn(
  state: GameState,
  playerIndex: PlayerIndex
): { ok: true } | { ok: false; error: string } {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Game is not currently in play.' };
  }
  if (!state.players[0] || !state.players[1]) {
    return { ok: false, error: 'Both players must be in the room.' };
  }
  if (state.currentTurn !== playerIndex) {
    return { ok: false, error: 'It is not your turn.' };
  }
  return { ok: true };
}

function advanceTurn(
  state: GameState,
  actor: PlayerIndex,
  extraTurn: boolean,
  now: number
): PlayerIndex | undefined {
  let skippedPlayer: PlayerIndex | undefined;

  if (extraTurn) {
    state.currentTurn = actor;
    state.isExtraTurn = true;
    state.turnNumber += 1;
  } else {
    const nextPlayer = oppositePlayer(actor);
    const nextState = state.players[nextPlayer]!;
    if (nextState.pendingMineSkip) {
      nextState.pendingMineSkip = false;
      skippedPlayer = nextPlayer;
      const skipTurnNum = state.turnNumber;
      state.logs.unshift({
        id: `log-${skipTurnNum}-skip-${state.logs.length + 1}`,
        turnNumber: skipTurnNum,
        actor: nextPlayer,
        kind: 'turn_skipped',
        timestamp: now,
      });
      state.currentTurn = actor;
      state.isExtraTurn = false;
      state.turnNumber += 1;
    } else {
      state.currentTurn = nextPlayer;
      state.isExtraTurn = false;
      state.turnNumber += 1;
    }
  }

  state.turnDeadline =
    state.settings.turnTimerSeconds > 0 ? now + state.settings.turnTimerSeconds * 1000 : null;
  return skippedPlayer;
}

function pushAbilityReplayFrame(
  next: GameState,
  frameWithoutStep: Omit<ReplayFrame, 'step'>,
  skipped: PlayerIndex | undefined
) {
  next.replayFrames.push({
    ...frameWithoutStep,
    step: next.replayFrames.length + 1,
  });
  if (skipped !== undefined) {
    next.replayFrames.push({
      step: next.replayFrames.length + 1,
      turnNumber: frameWithoutStep.turnNumber,
      actor: skipped,
      kind: 'turn_skipped',
      skippedPlayer: skipped,
      boards: captureReplayBoards(next),
    });
  }
}
function snapshotBoard(
  player: PlayerState,
  incomingCalls: Record<string, CalledCellRecord>
): ReplayBoardSnapshot {
  return {
    units: player.units.map((u) => ({ ...u })),
    mine: player.mine ? { ...player.mine } : null,
    decoy: player.decoy ? { ...player.decoy } : null,
    incomingCalls: cloneCallMap(incomingCalls),
  };
}

function captureReplayBoards(state: GameState): [ReplayBoardSnapshot, ReplayBoardSnapshot] {
  const p0 = state.players[0]!;
  const p1 = state.players[1]!;
  return [
    snapshotBoard(p0, p1.calledOpponentCells),
    snapshotBoard(p1, p0.calledOpponentCells),
  ];
}

function cloneCallMap(map: Record<string, CalledCellRecord>): Record<string, CalledCellRecord> {
  const out: Record<string, CalledCellRecord> = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = {
      ...v,
      injuredTypes: [...v.injuredTypes],
    };
  }
  return out;
}

function cloneSnapshot(snap: ReplayBoardSnapshot): ReplayBoardSnapshot {
  return {
    units: snap.units.map((u) => ({ ...u })),
    mine: snap.mine ? { ...snap.mine } : null,
    decoy: snap.decoy ? { ...snap.decoy } : null,
    incomingCalls: cloneCallMap(snap.incomingCalls),
  };
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    settings: { ...state.settings },
    players: [
      state.players[0] ? clonePlayer(state.players[0]) : null,
      state.players[1] ? clonePlayer(state.players[1]) : null,
    ],
    logs: state.logs.map((l) => ({
      ...l,
      ...(l.injuredTypes ? { injuredTypes: [...l.injuredTypes] } : {}),
    })),
    replayInitialBoards: state.replayInitialBoards
      ? [cloneSnapshot(state.replayInitialBoards[0]), cloneSnapshot(state.replayInitialBoards[1])]
      : null,
    replayFrames: state.replayFrames.map((f) => ({
      ...f,
      ...(f.injuredTypes ? { injuredTypes: [...f.injuredTypes] } : {}),
      boards: [cloneSnapshot(f.boards[0]), cloneSnapshot(f.boards[1])],
    })),
  };
}

function clonePlayer(p: PlayerState): PlayerState {
  return {
    ...p,
    units: p.units.map((u) => ({ ...u })),
    mine: p.mine ? { ...p.mine } : null,
    decoy: p.decoy ? { ...p.decoy } : null,
    calledOpponentCells: cloneCallMap(p.calledOpponentCells),
    usedAbilities: { ...p.usedAbilities },
  };
}
