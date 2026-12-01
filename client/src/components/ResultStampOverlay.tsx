import { AnimatePresence, motion } from 'framer-motion';

export interface StampDisplay {
  id: string;
  headline: string;
  subline: string;
  variant: 'nothing' | 'injured' | 'destroyed' | 'mine' | 'decoy' | 'scan';
  extraTurn?: boolean;
}

interface ResultStampOverlayProps {
  stamp: StampDisplay | null;
  onDismiss: () => void;
}

export function ResultStampOverlay({ stamp, onDismiss }: ResultStampOverlayProps) {
  return (
    <AnimatePresence mode="wait">
      {stamp && (
        <motion.button
          key={stamp.id}
          type="button"
          data-testid="result-stamp"
          initial={{ opacity: 0, scale: 1.18, rotate: -4, y: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: stamp.variant === 'destroyed' ? -2 : -1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -4 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={onDismiss}
          role="status"
          aria-live="polite"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center text-center px-5 py-2.5 rounded-2xl border-2 shadow-xl cursor-pointer select-none max-w-[92%] backdrop-blur-[2px]"
          style={{
            backgroundColor: 'var(--paper-card)',
            borderColor:
              stamp.variant === 'destroyed' || stamp.variant === 'mine'
                ? 'var(--ink-red)'
                : stamp.variant === 'decoy' || stamp.variant === 'scan'
                  ? 'var(--ink-amber)'
                  : stamp.variant === 'injured'
                    ? 'var(--ink-blue)'
                    : 'var(--ink-pencil)',
          }}
        >
          {stamp.variant === 'mine' && (
            <svg
              aria-hidden="true"
              viewBox="0 0 120 40"
              className="pointer-events-none absolute -inset-1 w-[calc(100%+0.5rem)] h-[calc(100%+0.5rem)]"
            >
              <motion.path
                d="M 6 20 L 0 18 M 114 20 L 120 18 M 14 6 L 8 0 M 106 6 L 112 0 M 14 34 L 8 40 M 106 34 L 112 40"
                stroke="var(--ink-red)"
                strokeWidth="2.4"
                strokeLinecap="round"
                initial={{ opacity: 0, pathLength: 0 }}
                animate={{ opacity: [1, 0.3, 0], pathLength: 1 }}
                transition={{ duration: 0.6 }}
              />
            </svg>
          )}

          <div className="flex items-center gap-2">
            <span
              className="font-hand font-bold text-3xl leading-none tracking-wide uppercase"
              style={{
                color:
                  stamp.variant === 'destroyed' || stamp.variant === 'mine'
                    ? 'var(--ink-red)'
                    : stamp.variant === 'decoy' || stamp.variant === 'scan'
                      ? 'var(--ink-amber)'
                      : stamp.variant === 'injured'
                        ? 'var(--ink-blue)'
                        : 'var(--ink-pencil)',
              }}
            >
              {stamp.headline}
            </span>

            {stamp.extraTurn && (
              <span
                className="shrink-0 px-2 py-0.5 rounded-full font-hand font-bold text-sm leading-none text-white"
                style={{ backgroundColor: '#b45309' }}
              >
                Extra Turn!
              </span>
            )}
          </div>

          <span className="font-note text-sm leading-tight mt-0.5" style={{ color: 'var(--ink-primary)' }}>
            {stamp.subline}
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
