import { describe, expect, it } from 'vitest';
import {
  CLASSIC_ROOM_SETTINGS,
  applyCallCell,
  applyIntent,
  chooseBotIntent,
  createInitialGameState,
  getAdjacentCells,
  joinSecondPlayer,
  placeUnits,
  projectStateForPlayer,
  randomizePlacements,
  setPlayerReady,
  type GameState,
  type UnitPlacementInput,
} from '../index.js';

const HUMAN_UNITS: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'A1' },
  { type: 'submarine', cell: 'A3' },
  { type: 'tank', cell: 'C5' },
  { type: 'tank', cell: 'C6' },
  { type: 'firefighter', cell: 'E8' },
  { type: 'firefighter', cell: 'F8' },
  { type: 'army', cell: 'I1' },
  { type: 'army', cell: 'I2' },
];

function startBotMatch(
  settings = CLASSIC_ROOM_SETTINGS,
  difficulty: 'casual' | 'tactical' = 'tactical'
): GameState {
  let state = createInitialGameState('BOT01', settings, 1, {
    isBotMatch: true,
    botDifficulty: difficulty,
  });
  state = joinSecondPlayer(state);
  state = (placeUnits(state, 0, HUMAN_UNITS) as { ok: true; state: GameState }).state;
  state = (placeUnits(state, 1, randomizePlacements(() => 0.42)) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 0, true, 1000) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 1, true, 1000) as { ok: true; state: GameState }).state;
  return state;
}

describe('Bot AI (Pure Hidden-Information Player)', () => {
  it('never picks already-called cells or disabled Classic abilities', () => {
    let state = startBotMatch(CLASSIC_ROOM_SETTINGS, 'tactical');
    for (let i = 0; i < 20 && state.phase === 'playing'; i++) {
      if (state.currentTurn === 1) {
        const botView = projectStateForPlayer(state, 1);
        const intent = chooseBotIntent(botView, 'tactical', () => 0.1);
        expect(intent.type).toBe('call');
        const res = applyIntent(state, 1, intent);
        expect(res.ok).toBe(true);
        if (!res.ok) return;
        state = res.state;
      } else {
        const humanView = projectStateForPlayer(state, 0);
        const target = Object.keys(humanView.roughGrid.calls).length === 0 ? 'J12' : 'J11';
        const res = applyCallCell(state, 0, target as 'J12');
        if (res.ok) state = res.state;
        else break;
      }
    }
  });

  it('targets neighbors of injured clues and avoids neighborhoods of Nothing calls', () => {
    let state = startBotMatch(CLASSIC_ROOM_SETTINGS, 'tactical');
    // Force bot to call E9 -> adjacent to Firefighter at E8 and F8 => Firefighter injured!
    state = (applyCallCell(state, 1, 'E9') as { ok: true; state: GameState }).state;
    // Human calls J12 (empty) -> turn back to Bot
    state = (applyCallCell(state, 0, 'J12') as { ok: true; state: GameState }).state;

    const botView = projectStateForPlayer(state, 1);
    const nextIntent = chooseBotIntent(botView, 'tactical', () => 0.5);
    expect(nextIntent.type).toBe('call');
    if (nextIntent.type === 'call') {
      const e9Neighbors = getAdjacentCells('E9');
      expect(e9Neighbors).toContain(nextIntent.cell);
    }
  });

  it('relocates threatened submarine when opponent calls adjacent and receives Submarine injured', () => {
    // Enable abilities; start on human turn
    let state = createInitialGameState('BOT02', undefined, 0, {
      isBotMatch: true,
      botDifficulty: 'tactical',
    });
    state = joinSecondPlayer(state);
    state = (placeUnits(state, 0, HUMAN_UNITS) as { ok: true; state: GameState }).state;
    // Place bot units explicitly with submarine at J1
    const botUnits: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'J1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C11' },
      { type: 'tank', cell: 'D11' },
      { type: 'firefighter', cell: 'F11' },
      { type: 'firefighter', cell: 'G11' },
      { type: 'army', cell: 'H11' },
      { type: 'army', cell: 'I11' },
    ];
    state = (placeUnits(state, 1, botUnits) as { ok: true; state: GameState }).state;
    state = (setPlayerReady(state, 0, true, 1000) as { ok: true; state: GameState }).state;
    state = (setPlayerReady(state, 1, true, 1000) as { ok: true; state: GameState }).state;

    // Human calls J2 -> hears "Submarine injured"
    state = (applyCallCell(state, 0, 'J2') as { ok: true; state: GameState }).state;

    const botView = projectStateForPlayer(state, 1);
    const intent = chooseBotIntent(botView, 'tactical', () => 0.5);
    expect(intent.type).toBe('submarine_relocate');
    if (intent.type === 'submarine_relocate') {
      expect(intent.fromCell).toBe('J1');
      expect(intent.toCell).not.toBe('J2');
    }
  });
});

