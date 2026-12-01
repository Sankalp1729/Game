import {
  UNIT_TYPES,
  type BoardUnit,
  type UnitTypeRosterSummary,
} from '@injured-destroyed/shared';
import { UnitMiniBadge } from './HandDrawnMarks';

interface UnitRosterStripProps {
  yourRoster: BoardUnit[];
  opponentRoster: UnitTypeRosterSummary[];
  compact?: boolean;
}

export function UnitRosterStrip({
  yourRoster,
  opponentRoster,
  compact = true,
}: UnitRosterStripProps) {
  const yourAlive = yourRoster.filter((u) => u.alive).length;
  const oppAlive = opponentRoster.reduce((acc, r) => acc + r.alive, 0);

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {/* Your 8 units */}
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg border bg-[var(--paper-card)]"
        style={{ borderColor: 'var(--paper-border)' }}
        title={`Your fleet: ${yourAlive} of 8 alive`}
      >
        <div className="flex flex-col leading-none pr-0.5">
          <span className="font-hand text-xs font-bold" style={{ color: 'var(--ink-blue)' }}>
            You
          </span>
          <span className="font-coord text-[9px] opacity-75">{yourAlive}/8</span>
        </div>
        <div className="flex items-center gap-0.5">
          {UNIT_TYPES.flatMap((t) =>
            yourRoster
              .filter((u) => u.type === t)
              .map((unit) => (
                <UnitMiniBadge
                  key={unit.id}
                  type={unit.type}
                  destroyed={!unit.alive}
                  owner="you"
                  size={compact ? 'xs' : 'sm'}
                />
              ))
          )}
        </div>
      </div>

      {/* Enemy 8 units */}
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg border bg-[var(--paper-card)]"
        style={{ borderColor: 'var(--paper-border)' }}
        title={`Enemy fleet: ${oppAlive} of 8 still alive`}
      >
        <div className="flex flex-col leading-none pr-0.5">
          <span className="font-hand text-xs font-bold" style={{ color: 'var(--ink-red)' }}>
            Enemy
          </span>
          <span className="font-coord text-[9px] opacity-75">{oppAlive}/8</span>
        </div>
        <div className="flex items-center gap-0.5">
          {opponentRoster.flatMap((summary) =>
            Array.from({ length: summary.total }, (_, idx) => (
              <UnitMiniBadge
                key={`${summary.type}-${idx}`}
                type={summary.type}
                destroyed={idx < summary.destroyed}
                owner="opponent"
                size={compact ? 'xs' : 'sm'}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
