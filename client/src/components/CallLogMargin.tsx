import { useState } from 'react';
import { History, ScrollText, X } from 'lucide-react';
import { UNIT_META, type PlayerIndex, type PublicLogEntry } from '@injured-destroyed/shared';

interface CallLogMarginProps {
  logs: PublicLogEntry[];
  you: PlayerIndex;
}

export function formatLogLine(entry: PublicLogEntry, you: PlayerIndex): {
  text: string;
  tone: 'blue' | 'red' | 'pencil' | 'amber' | 'green';
} {
  const isMe = entry.actor === you;
  const who = isMe ? 'You' : 'Opponent';

  switch (entry.kind) {
    case 'call': {
      const injured =
        entry.injuredTypes && entry.injuredTypes.length > 0
          ? entry.injuredTypes.map((t) => UNIT_META[t].injuredStamp).join(', ')
          : '';
      if (entry.hit === 'unit' && entry.destroyedUnitType) {
        const base = `${UNIT_META[entry.destroyedUnitType].label} destroyed!`;
        return {
          text: `${who} called ${entry.cell} — ${injured ? `${base} ${injured}` : base}`,
          tone: 'red',
        };
      }
      if (entry.hit === 'mine') {
        return {
          text: `${who} called ${entry.cell} — Mine!${injured ? ` ${injured}` : ''}`,
          tone: 'amber',
        };
      }
      if (entry.hit === 'decoy') {
        return {
          text: `${who} called ${entry.cell} — Decoy!${injured ? ` ${injured}` : ''}`,
          tone: 'amber',
        };
      }
      return {
        text: `${who} called ${entry.cell}: ${injured || 'Nothing'}`,
        tone: injured ? (isMe ? 'blue' : 'pencil') : 'pencil',
      };
    }
    case 'submarine_relocate':
      return {
        text: `${who} relocated a Submarine`,
        tone: isMe ? 'blue' : 'amber',
      };
    case 'tank_scan': {
      const targetLabel =
        entry.scanAxis === 'row' ? `Row ${entry.scanTarget}` : `Column ${entry.scanTarget}`;
      const resultLabel = entry.scanDetected ? 'Something here' : 'Nothing here';
      return {
        text: `${who} scanned ${targetLabel} — ${resultLabel}`,
        tone: entry.scanDetected ? 'amber' : 'pencil',
      };
    }
    case 'trap_placed':
      return {
        text: `${who} placed a hidden trap`,
        tone: isMe ? 'blue' : 'amber',
      };
    case 'turn_skipped':
      return {
        text: `${isMe ? 'Your' : "Opponent's"} turn skipped (Mine!)`,
        tone: 'red',
      };
    case 'turn_timeout':
      return {
        text: `${who} ran out of time`,
        tone: 'amber',
      };
    case 'game_over':
      return {
        text: isMe ? 'Victory! All 8 enemy units destroyed!' : 'Defeat — all your units destroyed.',
        tone: isMe ? 'green' : 'red',
      };
  }
}

const TONE_COLOR: Record<'blue' | 'red' | 'pencil' | 'amber' | 'green', string> = {
  blue: 'var(--ink-blue)',
  red: 'var(--ink-red)',
  pencil: 'var(--ink-pencil)',
  amber: 'var(--ink-amber)',
  green: 'var(--ink-green)',
};

export function CallLogMargin({ logs, you }: CallLogMarginProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const recentFive = logs.slice(0, 5);

  return (
    <>
      <aside
        aria-label="Call log"
        className="w-full lg:w-[260px] shrink-0 notebook-card paper-red-margin rounded-xl p-3 flex flex-col justify-between gap-2"
      >
        <div className="space-y-2 min-h-0">
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--paper-border)]">
            <h2 className="font-hand text-xl font-bold flex items-center gap-1.5">
              <ScrollText className="w-4 h-4" style={{ color: 'var(--ink-red)' }} />
              Recent Events
            </h2>
            <span className="font-coord text-[11px] opacity-75">
              {logs.length > 5 ? `5 of ${logs.length}` : logs.length}
            </span>
          </div>

          {recentFive.length === 0 ? (
            <p className="font-note text-sm opacity-75 py-2" style={{ color: 'var(--ink-pencil)' }}>
              Results will appear directly on the grid and here.
            </p>
          ) : (
            <ol className="space-y-1.5">
              {recentFive.map((entry) => {
                const formatted = formatLogLine(entry, you);
                return (
                  <li
                    key={entry.id}
                    className="text-sm font-note leading-snug pb-1 border-b border-dashed border-[var(--paper-border)] last:border-b-0"
                    style={{ color: TONE_COLOR[formatted.tone] }}
                  >
                    <span className="font-coord text-[10px] opacity-60 mr-1">
                      #{entry.turnNumber}
                    </span>
                    {formatted.text}
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="w-full py-1.5 px-2.5 rounded-lg border font-note text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--paper-card-alt)]"
          style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-blue)' }}
        >
          <History className="w-3.5 h-3.5" />
          Full history ({logs.length})
        </button>
      </aside>

      {/* Full history slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Full call history"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="notebook-card paper-red-margin w-full max-w-sm h-full p-4 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[var(--paper-border)]">
              <h2 className="font-hand text-2xl font-bold flex items-center gap-2">
                <History className="w-4 h-4" style={{ color: 'var(--ink-red)' }} />
                Full Call History ({logs.length})
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close full history"
                className="p-1.5 rounded-lg border cursor-pointer hover:bg-[var(--paper-card-alt)]"
                style={{ borderColor: 'var(--paper-border)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {logs.length === 0 ? (
              <p className="font-note text-base opacity-70 mt-4" style={{ color: 'var(--ink-pencil)' }}>
                No calls yet.
              </p>
            ) : (
              <ol className="flex-1 overflow-y-auto pr-1 space-y-2">
                {logs.map((entry) => {
                  const formatted = formatLogLine(entry, you);
                  return (
                    <li
                      key={entry.id}
                      className="text-sm font-note leading-snug pb-1.5 border-b border-dashed border-[var(--paper-border)]"
                      style={{ color: TONE_COLOR[formatted.tone] }}
                    >
                      <span className="font-coord text-[10px] opacity-60 mr-1.5">
                        #{entry.turnNumber}
                      </span>
                      {formatted.text}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      )}
    </>
  );
}
