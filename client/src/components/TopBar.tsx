import { Clock, HelpCircle, LogOut, Moon, Sun, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import type { ClientGameView } from '@injured-destroyed/shared';
import { UnitRosterStrip } from './UnitRosterStrip';

interface TopBarProps {
  connected: boolean;
  reconnecting: boolean;
  view: ClientGameView | null;
  muted: boolean;
  theme: 'light' | 'dark';
  secondsLeft: number | null;
  mineSkippedNoticeActive: boolean;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  connected,
  reconnecting,
  view,
  muted,
  theme,
  secondsLeft,
  mineSkippedNoticeActive,
  onToggleMute,
  onToggleTheme,
  onOpenHelp,
  onLeaveRoom,
}: TopBarProps) {
  const isPlaying = view?.phase === 'playing';
  const isMyTurn = Boolean(isPlaying && view && view.currentTurn === view.you);
  const isExtraTurn = Boolean(isMyTurn && view?.isExtraTurn);
  const timerEnabled = Boolean(isPlaying && view && view.settings.turnTimerSeconds > 0 && secondsLeft !== null);
  const timerPct =
    timerEnabled && view
      ? Math.max(0, Math.min(100, ((secondsLeft ?? 0) / view.settings.turnTimerSeconds) * 100))
      : 0;

  let bannerStyle: React.CSSProperties = {
    borderColor: 'var(--paper-border)',
    backgroundColor: 'var(--paper-card-alt)',
    color: 'var(--ink-pencil)',
  };
  let bannerText = 'Opponent is choosing';
  let showAnimatedDots = false;

  if (mineSkippedNoticeActive) {
    bannerStyle = {
      borderColor: 'var(--ink-red)',
      backgroundColor: 'rgba(198, 40, 40, 0.14)',
      color: 'var(--ink-red)',
    };
    bannerText = 'You hit a mine: turn skipped';
  } else if (isExtraTurn) {
    bannerStyle = {
      borderColor: '#d97706',
      backgroundColor: 'rgba(245, 158, 11, 0.16)',
      color: '#b45309',
      boxShadow: '0 0 14px rgba(245, 158, 11, 0.25)',
    };
    bannerText = 'EXTRA TURN: you destroyed a unit, go again!';
  } else if (isMyTurn) {
    bannerStyle = {
      borderColor: 'var(--ink-green)',
      backgroundColor: 'rgba(22, 101, 52, 0.12)',
      color: 'var(--ink-blue)',
      boxShadow: '0 0 14px rgba(24, 78, 163, 0.2)',
    };
    bannerText = 'YOUR TURN: pick a cell on the Rough Grid';
  } else if (isPlaying) {
    showAnimatedDots = true;
    bannerText = view?.isBotMatch ? 'Bot is choosing' : 'Opponent is choosing';
  }

  return (
    <header className="shrink-0 w-full z-20">
      <div className="max-w-[1600px] mx-auto h-16 px-3 sm:pl-11 sm:pr-4 border-b-2 border-[var(--paper-margin)] flex items-center justify-between gap-2 bg-[var(--paper-bg)]/95">
        {/* Left: Title + Room badge + connection */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-hand text-xl xl:text-2xl font-bold tracking-tight whitespace-nowrap">
            Injured &amp; Destroyed
          </span>
          {view && (
            <span className="font-coord text-[11px] font-bold px-1.5 py-0.5 rounded-md border bg-[var(--paper-card)] whitespace-nowrap">
              {view.isBotMatch ? 'Bot' : view.roomCode}
              {view.gameNumber > 1 ? ` #${view.gameNumber}` : ''}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 font-coord text-[11px] px-1.5 py-0.5 rounded-full border whitespace-nowrap"
            style={{
              borderColor: connected ? 'var(--ink-green)' : 'var(--ink-red)',
              color: connected ? 'var(--ink-green)' : 'var(--ink-red)',
            }}
            title={connected ? 'Connected to server' : 'Disconnected — reconnecting'}
          >
            {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span className="hidden 2xl:inline">{reconnecting ? 'Rejoining' : connected ? 'Live' : 'Offline'}</span>
          </span>
        </div>

        {/* Center: Play-phase Turn Banner OR Setup/Replay status */}
        {isPlaying && view ? (
          <div className="flex-1 min-w-0 flex items-center justify-center px-1">
            <div
              data-testid="turn-banner"
              className={`min-w-0 px-2.5 py-1 rounded-xl border-2 flex items-center gap-2 transition-all ${
                isMyTurn && !mineSkippedNoticeActive ? 'animate-pulse' : ''
              }`}
              style={bannerStyle}
            >
              <span className="font-hand text-base lg:text-lg 2xl:text-2xl font-bold leading-none whitespace-nowrap">
                {bannerText}
                {showAnimatedDots && (
                  <span className="inline-flex w-5 justify-start" aria-hidden="true">
                    <span className="animate-bounce" style={{ animationDelay: '0ms' }}>.</span>
                    <span className="animate-bounce" style={{ animationDelay: '150ms' }}>.</span>
                    <span className="animate-bounce" style={{ animationDelay: '300ms' }}>.</span>
                  </span>
                )}
              </span>

              {timerEnabled && secondsLeft !== null && (
                <span
                  className="shrink-0 inline-flex items-center gap-1 font-coord text-xs font-bold px-1.5 py-0.5 rounded bg-[var(--paper-card)] border"
                  style={{
                    borderColor: secondsLeft <= 8 ? 'var(--ink-red)' : 'var(--paper-border)',
                    color: secondsLeft <= 8 ? 'var(--ink-red)' : 'var(--ink-primary)',
                  }}
                >
                  <Clock className="w-3 h-3" />
                  {secondsLeft}s
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-w-0 flex justify-center">
            {view?.phase === 'setup' && (
              <span className="font-note text-sm font-bold px-3 py-1 rounded-full border bg-[var(--paper-card)]" style={{ borderColor: 'var(--paper-border)' }}>
                {view.opponentJoined
                  ? view.opponentReady
                    ? view.isBotMatch ? 'Bot is ready' : 'Opponent is ready'
                    : 'Opponent joined — placing fleet'
                  : 'Waiting for opponent to join'}
              </span>
            )}
          </div>
        )}

        {/* Right: Rosters (during battle) + Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isPlaying && view && (
            <UnitRosterStrip
              yourRoster={view.yourRoster}
              opponentRoster={view.opponentRoster}
              compact
            />
          )}

          <button
            type="button"
            onClick={onOpenHelp}
            data-testid="help-tutorial-btn"
            aria-label="How to play tutorial"
            title="Open the 5-step tutorial (?)"
            className="w-8 h-8 rounded-lg border notebook-card flex items-center justify-center font-hand text-lg font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
            style={{ color: 'var(--ink-blue)' }}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="w-8 h-8 rounded-lg border notebook-card flex items-center justify-center cursor-pointer hover:bg-[var(--paper-card-alt)]"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Enable night study mode' : 'Disable night study mode'}
            title={theme === 'light' ? 'Night Study Mode' : 'Daylight Notebook Mode'}
            className="w-8 h-8 rounded-lg border notebook-card flex items-center justify-center cursor-pointer hover:bg-[var(--paper-card-alt)]"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {view && (
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Leave room"
              title="Leave current room"
              className="h-8 px-2 rounded-lg border notebook-card inline-flex items-center gap-1 font-note text-xs font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
              style={{ color: 'var(--ink-red)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Leave</span>
            </button>
          )}
        </div>
      </div>

      {/* Shrinking Turn Timer Bar directly under the Top Bar */}
      {timerEnabled && (
        <div className="w-full h-1 bg-[var(--paper-card-alt)] overflow-hidden" aria-hidden="true">
          <div
            className="h-full transition-[width] duration-250 ease-linear"
            style={{
              width: `${timerPct}%`,
              backgroundColor:
                (secondsLeft ?? 30) <= 8
                  ? 'var(--ink-red)'
                  : (secondsLeft ?? 30) <= 15
                    ? 'var(--ink-amber)'
                    : 'var(--ink-blue)',
            }}
          />
        </div>
      )}
    </header>
  );
}
