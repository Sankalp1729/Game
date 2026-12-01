import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { UNIT_META, type ClientGameView, type ReplayFrame } from '@injured-destroyed/shared';
import { NotebookGrid } from './NotebookGrid';
import { CallLogMargin } from './CallLogMargin';

interface ReplayScreenProps {
  view: ClientGameView;
  onRequestRematch: () => Promise<{ ok: boolean; error?: string }>;
}

function describeFrame(frame: ReplayFrame | undefined, you: 0 | 1): string {
  if (!frame) return 'Initial secret placements revealed for both players.';
  const actorName = frame.actor === you ? 'You' : 'Opponent';
  switch (frame.kind) {
    case 'call': {
      const inj =
        frame.injuredTypes && frame.injuredTypes.length > 0
          ? frame.injuredTypes.map((t) => UNIT_META[t].injuredStamp).join(', ')
          : '';
      if (frame.hit === 'unit' && frame.destroyedUnitType) {
        return `${actorName} called ${frame.cell} — ${UNIT_META[frame.destroyedUnitType].label} destroyed!${inj ? ` ${inj}` : ''}`;
      }
      if (frame.hit === 'mine') {
        return `${actorName} called ${frame.cell} — Mine triggered!${inj ? ` ${inj}` : ''}`;
      }
      if (frame.hit === 'decoy') {
        const fakeLabel = frame.decoyFakeType ? UNIT_META[frame.decoyFakeType].label : 'Unit';
        return `${actorName} called ${frame.cell} — ${fakeLabel} Decoy revealed!${inj ? ` ${inj}` : ''}`;
      }
      return `${actorName} called ${frame.cell} — ${inj || 'Nothing'}`;
    }
    case 'submarine_relocate':
      return `${actorName} relocated Submarine from ${frame.fromCell} to ${frame.toCell}`;
    case 'tank_scan':
      return `${actorName} scanned ${frame.scanAxis === 'row' ? `Row ${frame.scanTarget}` : `Column ${frame.scanTarget}`} — ${
        frame.scanDetected ? 'Something here' : 'Nothing here'
      }`;
    case 'place_mine':
      return `${actorName} planted a Mine at ${frame.cell}`;
    case 'place_decoy': {
      const fakeLabel = frame.decoyFakeType ? UNIT_META[frame.decoyFakeType].label : 'Unit';
      return `${actorName} placed a ${fakeLabel} Decoy at ${frame.cell}`;
    }
    case 'turn_skipped':
      return `${frame.skippedPlayer === you ? 'Your' : "Opponent's"} normal turn was skipped by Mine!`;
    case 'turn_timeout':
      return `${actorName} ran out of time`;
    default:
      return 'Move recorded';
  }
}

export function ReplayScreen({ view, onRequestRematch }: ReplayScreenProps) {
  const replay = view.replay;
  const totalSteps = replay?.frames.length ?? 0;
  const [step, setStep] = useState<number>(totalSteps);
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    setStep(totalSteps);
  }, [totalSteps]);

  useEffect(() => {
    if (!autoPlay) return;
    if (step >= totalSteps) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((s) => {
        if (s >= totalSteps) {
          setAutoPlay(false);
          return s;
        }
        return s + 1;
      });
    }, 850);
    return () => window.clearInterval(timer);
  }, [autoPlay, step, totalSteps]);

  const youWon = view.winner === view.you;
  const opponentIndex = view.you === 0 ? 1 : 0;

  const activeFrame = step > 0 && replay ? replay.frames[step - 1] : undefined;
  const boards =
    step === 0 || !activeFrame ? replay?.initialBoards : activeFrame.boards;

  const yourBoard = boards?.[view.you];
  const oppBoard = boards?.[opponentIndex];

  return (
    <div className="h-full min-h-0 max-w-[1600px] w-full mx-auto px-3 sm:pl-11 sm:pr-4 py-1.5 flex flex-col gap-2 overflow-hidden">
      {/* Winner Banner + Rematch */}
      <div
        className="notebook-card rounded-xl px-4 py-2 flex items-center justify-between gap-3 border-2 shrink-0"
        style={{ borderColor: youWon ? 'var(--ink-green)' : 'var(--ink-red)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: youWon ? 'rgba(22, 101, 52, 0.14)' : 'rgba(198, 40, 40, 0.14)',
              color: youWon ? 'var(--ink-green)' : 'var(--ink-red)',
            }}
          >
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1
              className="font-hand text-3xl font-bold leading-none truncate"
              style={{ color: youWon ? 'var(--ink-green)' : 'var(--ink-red)' }}
            >
              {youWon ? 'Victory! Enemy Fleet Neutralized' : 'Defeat! All Units Destroyed'}
            </h1>
            <p className="font-note text-xs opacity-80 truncate">
              Both secret boards are now unmasked. Scrub through every move below or challenge a rematch.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {view.opponentWantsRematch && !view.yourWantsRematch && (
            <span className="font-note text-xs font-bold" style={{ color: 'var(--ink-green)' }}>
              Opponent wants a rematch!
            </span>
          )}
          <button
            type="button"
            disabled={view.yourWantsRematch}
            onClick={() => onRequestRematch()}
            className="px-4 py-1.5 rounded-xl font-hand text-2xl font-bold text-white inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-60 leading-none"
            style={{ backgroundColor: 'var(--ink-blue)' }}
          >
            <RotateCcw className="w-4 h-4" />
            {view.yourWantsRematch
              ? 'Waiting for Opponent...'
              : view.opponentWantsRematch
                ? 'Accept Rematch!'
                : 'Rematch'}
          </button>
        </div>
      </div>

      {/* Compact Replay Scrubber */}
      {replay && (
        <div className="notebook-card rounded-xl px-4 py-1.5 flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStep((s) => Math.max(0, s - 1));
              }}
              disabled={step === 0}
              aria-label="Previous step"
              className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--paper-border)' }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (step >= totalSteps) setStep(0);
                setAutoPlay((p) => !p);
              }}
              className="px-2.5 py-1 rounded-lg border font-note font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: 'var(--ink-blue)', color: 'var(--ink-blue)' }}
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoPlay ? 'Pause' : 'Play Replay'}
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStep((s) => Math.min(totalSteps, s + 1));
              }}
              disabled={step >= totalSteps}
              aria-label="Next step"
              className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--paper-border)' }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <input
            type="range"
            min={0}
            max={totalSteps}
            value={step}
            onChange={(e) => {
              setAutoPlay(false);
              setStep(Number(e.target.value));
            }}
            aria-label="Replay step scrubber"
            className="w-48 accent-[var(--ink-blue)] cursor-pointer shrink-0"
          />

          <span className="font-coord text-xs font-bold px-2 py-0.5 rounded bg-[var(--paper-card-alt)] shrink-0">
            {step}/{totalSteps}
          </span>

          <p className="font-note text-sm font-bold truncate flex-1 min-w-0" style={{ color: 'var(--ink-primary)' }}>
            {describeFrame(activeFrame, view.you)}
          </p>
        </div>
      )}

      {/* Side-by-Side Revealed Boards + Compact Call Log */}
      <div className="flex-1 min-h-0 flex gap-3 items-stretch overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 h-full">
          <NotebookGrid
            title="Opponent's Board (Revealed)"
            mode="replay"
            heightReservePx={280}
            units={oppBoard?.units ?? []}
            mine={oppBoard?.mine ?? null}
            decoy={oppBoard?.decoy ?? null}
            calls={oppBoard?.incomingCalls ?? {}}
            lastCalledCell={
              activeFrame && activeFrame.actor === view.you ? activeFrame.cell ?? null : null
            }
            scanHighlight={
              activeFrame?.kind === 'tank_scan' && activeFrame.actor === view.you && activeFrame.scanAxis && activeFrame.scanTarget
                ? { axis: activeFrame.scanAxis, target: activeFrame.scanTarget }
                : null
            }
          />
        </div>

        <div className="flex-1 min-w-0 min-h-0 h-full">
          <NotebookGrid
            title="Your Board (Revealed)"
            mode="replay"
            heightReservePx={280}
            units={yourBoard?.units ?? []}
            mine={yourBoard?.mine ?? null}
            decoy={yourBoard?.decoy ?? null}
            calls={yourBoard?.incomingCalls ?? {}}
            lastCalledCell={
              activeFrame && activeFrame.actor !== view.you ? activeFrame.cell ?? null : null
            }
            scanHighlight={
              activeFrame?.kind === 'tank_scan' && activeFrame.actor !== view.you && activeFrame.scanAxis && activeFrame.scanTarget
                ? { axis: activeFrame.scanAxis, target: activeFrame.scanTarget }
                : null
            }
          />
        </div>

        <CallLogMargin logs={view.logs} you={view.you} />
      </div>
    </div>
  );
}
