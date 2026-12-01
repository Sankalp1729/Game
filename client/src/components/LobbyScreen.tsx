import { useState } from 'react';
import { Bot, Clock, HelpCircle, Play, Sparkles, Users } from 'lucide-react';
import {
  CLASSIC_ROOM_SETTINGS,
  DEFAULT_ROOM_SETTINGS,
  type BotDifficulty,
  type RoomSettings,
} from '@injured-destroyed/shared';
import { ArmyIcon, FirefighterIcon, SubmarineIcon, TankIcon } from './UnitIcons';

interface LobbyScreenProps {
  connected: boolean;
  initialRoomCode?: string;
  onCreateRoom: (
    settings: RoomSettings,
    options?: { vsBot?: boolean; botDifficulty?: BotDifficulty }
  ) => Promise<void>;
  onJoinRoom: (roomCode: string) => Promise<void>;
  onOpenTutorial: () => void;
}

export function LobbyScreen({
  connected,
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onOpenTutorial,
}: LobbyScreenProps) {
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_ROOM_SETTINGS);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('tactical');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [busy, setBusy] = useState(false);

  const isClassic =
    !settings.submarineRelocate &&
    !settings.tankScan &&
    !settings.mine &&
    !settings.decoy;

  const handleCreate = async (vsBot = false) => {
    setBusy(true);
    try {
      await onCreateRoom(settings, vsBot ? { vsBot: true, botDifficulty } : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length !== 5) return;
    setBusy(true);
    try {
      await onJoinRoom(joinCode.trim().toUpperCase());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full min-h-0 max-w-5xl w-full mx-auto px-4 sm:pl-12 sm:pr-4 py-2 flex flex-col justify-center gap-3 overflow-hidden">
      {/* Compact Hero */}
      <div className="text-center space-y-1 shrink-0">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span
            className="font-coord text-[11px] uppercase tracking-widest px-2.5 py-0.5 rounded-full border"
            style={{ borderColor: 'var(--ink-red)', color: 'var(--ink-red)' }}
          >
            Two-Player Hidden-Information Deduction
          </span>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="inline-flex items-center gap-1 font-note text-xs font-bold px-2.5 py-0.5 rounded-full border cursor-pointer hover:bg-[var(--paper-card-alt)]"
            style={{ borderColor: 'var(--ink-blue)', color: 'var(--ink-blue)' }}
          >
            <HelpCircle className="w-3.5 h-3.5" /> Interactive 5-Step Guide
          </button>
        </div>

        <h1 className="font-hand text-4xl xl:text-5xl font-bold tracking-tight leading-none">
          Injured &amp; Destroyed
        </h1>
        <p className="font-note text-base max-w-2xl mx-auto opacity-85 leading-snug" style={{ color: 'var(--ink-pencil)' }}>
          Hide 8 units on a 12&times;10 notebook grid. Call coordinates, read 8-directional injury clues directly on the board, and outwit your opponent.
        </p>
      </div>

      {/* Two-Column Lobby Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
        {/* Left: Create Room & Options */}
        <section className="notebook-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-hand text-2xl font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--ink-blue)' }} />
              Create New Room
            </h2>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...(isClassic ? DEFAULT_ROOM_SETTINGS : CLASSIC_ROOM_SETTINGS),
                  turnTimerSeconds: prev.turnTimerSeconds,
                }))
              }
              className="font-note text-xs font-bold px-2.5 py-1 rounded-md border cursor-pointer"
              style={{
                borderColor: isClassic ? 'var(--ink-blue)' : 'var(--paper-border)',
                color: isClassic ? 'var(--ink-blue)' : 'var(--ink-pencil)',
                backgroundColor: isClassic ? 'var(--highlight-cell)' : 'transparent',
              }}
            >
              {isClassic ? 'Pure Classic Active' : 'Switch to Pure Classic'}
            </button>
          </div>

          <div className="space-y-1.5">
            {(
              [
                ['submarineRelocate', 'Submarine Relocate', 'Move a living Submarine 1 cell safely & clear enemy Sub clues'],
                ['tankScan', 'Tank Scan', 'Scan any Row or Column for real living units'],
                ['mine', 'Mine (1 per player)', 'Plant a trap that makes opponent skip their next turn'],
                ['decoy', 'Decoy (1 per player)', 'Fake unit emitting injured clues until directly called'],
              ] as const
            ).map(([key, title, desc]) => (
              <label
                key={key}
                className="flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors hover:bg-[var(--paper-card-alt)]"
                style={{ borderColor: 'var(--paper-border)' }}
              >
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[var(--ink-blue)]"
                />
                <div className="leading-tight">
                  <div className="font-note font-bold text-sm">{title}</div>
                  <div className="font-note text-[11px] opacity-75" style={{ color: 'var(--ink-pencil)' }}>
                    {desc}
                  </div>
                </div>
              </label>
            ))}

            <label
              className="flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors hover:bg-[var(--paper-card-alt)]"
              style={{ borderColor: 'var(--paper-border)' }}
            >
              <input
                type="checkbox"
                checked={settings.turnTimerSeconds === 30}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, turnTimerSeconds: e.target.checked ? 30 : 0 }))
                }
                className="mt-0.5 h-4 w-4 accent-[var(--ink-blue)]"
              />
              <div className="leading-tight">
                <div className="font-note font-bold text-sm flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> 30-Second Turn Timer
                </div>
                <div className="font-note text-[11px] opacity-75" style={{ color: 'var(--ink-pencil)' }}>
                  Off by default for relaxed deduction.
                </div>
              </div>
            </label>
          </div>

          <button
            type="button"
            disabled={!connected || busy}
            onClick={() => handleCreate(false)}
            className="w-full py-2.5 rounded-xl font-hand text-2xl font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-50"
            style={{ backgroundColor: 'var(--ink-blue)' }}
          >
            <Play className="w-5 h-5" />
            {busy ? 'Opening Notebook...' : 'Create Room (2 Players)'}
          </button>
        </section>

        {/* Right: Play vs Bot + Join Code + Fleet Icons */}
        <section className="notebook-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          {/* Solo Practice vs Bot */}
          <div
            className="p-3 rounded-xl border border-dashed space-y-2"
            style={{ borderColor: 'var(--ink-green)', backgroundColor: 'var(--paper-card-alt)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-hand text-2xl font-bold flex items-center gap-1.5 leading-none">
                <Bot className="w-5 h-5" style={{ color: 'var(--ink-green)' }} />
                Solo Practice vs Bot
              </span>
              <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--paper-border)' }}>
                {(['casual', 'tactical'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setBotDifficulty(level)}
                    className="px-2.5 py-0.5 font-note text-xs font-bold capitalize cursor-pointer transition-colors"
                    style={{
                      backgroundColor: botDifficulty === level ? 'var(--ink-green)' : 'var(--paper-card)',
                      color: botDifficulty === level ? '#ffffff' : 'var(--ink-pencil)',
                    }}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!connected || busy}
              onClick={() => handleCreate(true)}
              className="w-full py-2 rounded-xl font-hand text-2xl font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-50"
              style={{ backgroundColor: 'var(--ink-green)' }}
            >
              <Bot className="w-5 h-5" />
              Play vs Bot
            </button>
          </div>

          {/* Join With Room Code */}
          <form onSubmit={handleJoin} className="space-y-2">
            <h2 className="font-hand text-2xl font-bold flex items-center gap-1.5 leading-none">
              <Users className="w-4 h-4" style={{ color: 'var(--ink-red)' }} />
              Join With Room Code
            </h2>
            <div className="flex gap-2">
              <input
                id="room-code-input"
                type="text"
                maxLength={5}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="K7M2P"
                aria-label="5-Character Room Code"
                className="flex-1 px-3 py-2 rounded-xl border-2 font-coord text-xl font-bold tracking-[0.2em] text-center uppercase bg-[var(--paper-card-alt)] focus:outline-none focus:border-[var(--ink-blue)]"
                style={{ borderColor: 'var(--paper-border)' }}
              />
              <button
                type="submit"
                disabled={!connected || busy || joinCode.trim().length !== 5}
                className="px-5 py-2 rounded-xl font-hand text-2xl font-bold text-white cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-45 shrink-0"
                style={{ backgroundColor: 'var(--ink-red)' }}
              >
                Join Match
              </button>
            </div>
          </form>

          {/* Compact Unit Icon Quick Reference */}
          <div
            className="p-2.5 rounded-xl border border-dashed font-note text-xs space-y-1.5"
            style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-pencil)' }}
          >
            <div className="font-bold flex items-center justify-between" style={{ color: 'var(--ink-primary)' }}>
              <span>Your 8 Units (1 cell each, neighbours allowed)</span>
              <span className="opacity-70">No account needed</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  ['Submarine ×2', SubmarineIcon],
                  ['Tank ×2', TankIcon],
                  ['Firefighter ×2', FirefighterIcon],
                  ['Army ×2', ArmyIcon],
                ] as const
              ).map(([label, Icon]) => (
                <div
                  key={label}
                  className="flex items-center gap-1 px-1.5 py-1 rounded border bg-[var(--paper-card-alt)] font-bold"
                  style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-primary)' }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-blue)' }} />
                  <span className="truncate text-[11px]">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
