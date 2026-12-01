import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair, HelpCircle, Sparkles, Trophy, X } from 'lucide-react';
import { ArmyIcon, FirefighterIcon, SubmarineIcon, TankIcon } from './UnitIcons';
import { HandCircleUnit, HandCrossX } from './HandDrawnMarks';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    title: '1. Hide your 8 units on the grid',
    body: 'Before battle starts, place 2 Submarines, 2 Tanks, 2 Firefighters, and 2 Armies anywhere on your grid. Units can even touch each other, and your opponent never sees them.',
  },
  {
    title: '2. Each turn, call a cell to attack',
    body: 'On your turn, pick any uncalled coordinate on the Rough Grid (enemy waters) and press "Call it!" to investigate that cell.',
  },
  {
    title: '3. Hit a unit to destroy it and get an extra turn',
    body: 'If a living enemy unit sits on that cell, it is destroyed and circled in red — and you immediately get an Extra Turn to go again!',
  },
  {
    title: "4. No hit? Listen for 'injured' clues from neighbours",
    body: "Every call also checks the 8 surrounding cells (including diagonals). If an Army is next to your shot, you'll get an Army injured badge so you know to close in.",
  },
  {
    title: '5. Destroy all 8 enemy units to win',
    body: 'Use your clues and notebook notes to track down every hidden unit. First commander to destroy all 8 real enemy units wins the match!',
  },
] as const;

const MOCK_CELLS = [
  'A1', 'A2', 'A3', 'A4',
  'B1', 'B2', 'B3', 'B4',
  'C1', 'C2', 'C3', 'C4',
] as const;

export function OnboardingModal({ open, onClose }: OnboardingModalProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const current = STEPS[step];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="notebook-card rounded-2xl max-w-xl w-full p-5 shadow-2xl space-y-4 border-2" style={{ borderColor: 'var(--ink-blue)' }}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--paper-border)]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5" style={{ color: 'var(--ink-blue)' }} />
            <h2 id="onboarding-title" className="font-hand text-3xl font-bold leading-none">
              How to Play — Injured &amp; Destroyed
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip tutorial"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-note text-xs font-bold cursor-pointer hover:bg-[var(--paper-card-alt)]"
            style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-pencil)' }}
          >
            <X className="w-3.5 h-3.5" /> Skip
          </button>
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className="h-2 flex-1 rounded-full cursor-pointer transition-all"
              style={{
                backgroundColor: idx === step ? 'var(--ink-blue)' : idx < step ? 'var(--ink-green)' : 'var(--paper-border)',
              }}
            />
          ))}
        </div>

        {/* Interactive Mock Grid + Step Text */}
        <div className="grid grid-cols-[190px_1fr] gap-4 items-center">
          {/* Tiny 4x3 mock grid */}
          <div
            className="rounded-xl border p-2 bg-[var(--paper-card-alt)]"
            style={{ borderColor: 'var(--paper-border)' }}
            aria-label="Tutorial example grid"
          >
            <div className="grid grid-cols-4 gap-1">
              {MOCK_CELLS.map((cell) => {
                const isNeighborOfB2 =
                  step === 3 &&
                  ['A1', 'A2', 'A3', 'B1', 'B3', 'C1', 'C2', 'C3'].includes(cell);
                return (
                  <div
                    key={cell}
                    className="aspect-square rounded border flex flex-col items-center justify-center relative text-[10px] font-coord transition-colors"
                    style={{
                      borderColor: isNeighborOfB2 ? 'var(--ink-blue)' : 'var(--paper-border)',
                      borderStyle: isNeighborOfB2 ? 'dashed' : 'solid',
                      backgroundColor:
                        step === 1 && cell === 'B2'
                          ? 'var(--highlight-cell)'
                          : isNeighborOfB2
                            ? 'rgba(24, 78, 163, 0.09)'
                            : 'var(--paper-card)',
                    }}
                  >
                    {step === 0 && cell === 'A1' && <HandCircleUnit unitType="submarine" color="blue" sizeClass="w-7 h-7" iconClass="w-4 h-4" />}
                    {step === 0 && cell === 'A2' && <HandCircleUnit unitType="tank" color="blue" sizeClass="w-7 h-7" iconClass="w-4 h-4" />}
                    {step === 0 && cell === 'B4' && <HandCircleUnit unitType="firefighter" color="blue" sizeClass="w-7 h-7" iconClass="w-4 h-4" />}
                    {step === 0 && cell === 'C3' && <HandCircleUnit unitType="army" color="blue" sizeClass="w-7 h-7" iconClass="w-4 h-4" />}

                    {step === 1 && cell === 'B2' && (
                      <Crosshair className="w-5 h-5 animate-pulse" style={{ color: 'var(--ink-red)' }} />
                    )}

                    {step === 2 && cell === 'B2' && (
                      <HandCircleUnit unitType="tank" color="red" animateCircle sizeClass="w-8 h-8" iconClass="w-4 h-4" />
                    )}

                    {step === 3 && cell === 'B2' && (
                      <div className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[var(--paper-card-alt)] border border-[var(--paper-border)]">
                        <ArmyIcon className="w-3.5 h-3.5" style={{ color: 'var(--ink-blue)' }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-red)]" />
                      </div>
                    )}
                    {step === 3 && cell === 'C3' && (
                      <ArmyIcon className="w-4 h-4 opacity-50" style={{ color: 'var(--ink-pencil)' }} />
                    )}

                    {step === 4 && ['A1', 'A2', 'B3', 'C3'].includes(cell) && (
                      <HandCircleUnit
                        unitType={cell === 'A1' ? 'submarine' : cell === 'A2' ? 'tank' : cell === 'B3' ? 'firefighter' : 'army'}
                        color="red"
                        sizeClass="w-7 h-7"
                        iconClass="w-4 h-4"
                      />
                    )}
                    {step === 4 && cell === 'B1' && <HandCrossX sizeClass="w-4 h-4" />}
                  </div>
                );
              })}
            </div>

            <div className="mt-1.5 text-center font-note text-xs font-bold" style={{ color: 'var(--ink-blue)' }}>
              {step === 0 && 'Your hidden fleet'}
              {step === 1 && 'Targeting cell B2'}
              {step === 2 && 'Tank Destroyed — Extra Turn!'}
              {step === 3 && 'Army injured at B2 -> check neighbours'}
              {step === 4 && '8 of 8 destroyed = Victory!'}
            </div>
          </div>

          {/* Step description */}
          <div className="space-y-3">
            <h3 className="font-hand text-3xl font-bold leading-tight" style={{ color: 'var(--ink-blue)' }}>
              {current.title}
            </h3>
            <p className="font-note text-base leading-snug">{current.body}</p>

            {/* Quick unit icon strip on step 0 */}
            {step === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    ['Submarine ×2', SubmarineIcon],
                    ['Tank ×2', TankIcon],
                    ['Firefighter ×2', FirefighterIcon],
                    ['Army ×2', ArmyIcon],
                  ] as const
                ).map(([lbl, Icon]) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-note font-bold bg-[var(--paper-card-alt)]"
                    style={{ borderColor: 'var(--paper-border)' }}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: 'var(--ink-blue)' }} />
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-note font-bold text-white" style={{ backgroundColor: '#b45309' }}>
                <Sparkles className="w-3.5 h-3.5" /> Extra Turn granted immediately!
              </div>
            )}

            {step === 4 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-note font-bold text-white" style={{ backgroundColor: 'var(--ink-green)' }}>
                <Trophy className="w-3.5 h-3.5" /> Full board reveal &amp; replay after!
              </div>
            )}
          </div>
        </div>

        {/* Permanent reminder */}
        <div
          className="px-3 py-2 rounded-xl border border-dashed text-sm font-note font-bold text-center"
          style={{
            borderColor: 'var(--paper-border)',
            backgroundColor: 'var(--paper-card-alt)',
            color: 'var(--ink-primary)',
          }}
        >
          Your notes are just reminders. The game never uses them.
        </div>

        {/* Navigation footer */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-note font-bold text-sm cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--paper-border)' }}
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </button>

          <span className="font-coord text-xs opacity-75">
            Step {step + 1} of {STEPS.length}
          </span>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl font-hand text-2xl font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--ink-blue)' }}
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl font-hand text-2xl font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--ink-green)' }}
            >
              Start Playing!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

