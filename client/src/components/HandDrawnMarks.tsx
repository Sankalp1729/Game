import { motion } from 'framer-motion';
import { UNIT_META, type UnitType } from '@injured-destroyed/shared';
import { UnitIcon } from './UnitIcons';

interface HandCircleUnitProps {
  unitType: UnitType;
  color: 'blue' | 'red' | 'pencil' | 'amber';
  animateCircle?: boolean;
  sizeClass?: string;
  iconClass?: string;
  dashed?: boolean;
}

const COLOR_VAR: Record<'blue' | 'red' | 'pencil' | 'amber', string> = {
  blue: 'var(--ink-blue)',
  red: 'var(--ink-red)',
  pencil: 'var(--ink-pencil)',
  amber: 'var(--ink-amber)',
};

export function HandCircleUnit({
  unitType,
  color,
  animateCircle = false,
  sizeClass = 'w-8 h-8',
  iconClass = 'w-5 h-5',
  dashed = false,
}: HandCircleUnitProps) {
  const strokeColor = COLOR_VAR[color];

  return (
    <div className={`relative inline-flex items-center justify-center ${sizeClass} select-none`}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full overflow-visible">
        <motion.path
          d="M 21 4 C 31 3.5, 36.5 11.5, 35.5 21 C 34.5 31.5, 26.5 36.5, 18.5 35.5 C 9 34.5, 3.8 27, 4.5 18 C 5.2 9.5, 12.5 4.2, 22.5 5.2"
          fill="none"
          stroke={strokeColor}
          strokeWidth={color === 'red' ? 2.8 : 2.1}
          strokeLinecap="round"
          strokeDasharray={dashed ? '4 4' : undefined}
          initial={animateCircle ? { pathLength: 0, opacity: 0.4 } : { pathLength: 1, opacity: 1 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: animateCircle ? 0.42 : 0, ease: 'easeOut' }}
        />
      </svg>
      <UnitIcon type={unitType} className={`${iconClass} relative z-10`} style={{ color: strokeColor }} />
    </div>
  );
}

export function HandCrossX({
  color = 'pencil',
  sizeClass = 'w-5 h-5',
  opacity = 1,
}: {
  color?: 'blue' | 'red' | 'pencil';
  sizeClass?: string;
  opacity?: number;
}) {
  const strokeColor = COLOR_VAR[color];
  return (
    <svg viewBox="0 0 36 36" className={`${sizeClass} overflow-visible`} style={{ opacity }} aria-hidden="true">
      <motion.path
        d="M 8 9 Q 18 18 28 27"
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.14 }}
      />
      <motion.path
        d="M 27 8 Q 17 18 9 28"
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.14, delay: 0.06 }}
      />
    </svg>
  );
}

export function HandMineMark({ triggered = false, sizeClass = 'w-6 h-6' }: { triggered?: boolean; sizeClass?: string }) {
  const strokeColor = triggered ? 'var(--ink-red)' : 'var(--ink-amber)';
  return (
    <svg viewBox="0 0 36 36" className={`${sizeClass} overflow-visible`} aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r="7.2"
        fill={triggered ? 'rgba(198,40,40,0.2)' : 'rgba(180,83,9,0.14)'}
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      <path
        d="M18 4.5 L18 10 M18 26 L18 31.5 M4.5 18 L10 18 M26 18 L31.5 18 M8.5 8.5 L12.5 12.5 M23.5 23.5 L27.5 27.5 M27.5 8.5 L23.5 12.5 M12.5 23.5 L8.5 27.5"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="2.2" fill={strokeColor} />
    </svg>
  );
}

export function UnitMiniBadge({
  type,
  destroyed = false,
  owner = 'you',
  size = 'md',
}: {
  type: UnitType;
  destroyed?: boolean;
  owner?: 'you' | 'opponent';
  size?: 'xs' | 'sm' | 'md';
}) {
  const meta = UNIT_META[type];
  const color = destroyed
    ? 'var(--ink-red)'
    : owner === 'you'
      ? 'var(--ink-blue)'
      : 'var(--ink-primary)';

  const boxClass = size === 'xs' ? 'w-[22px] h-[22px]' : size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const iconClass = size === 'xs' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <div
      title={`${meta.label}${destroyed ? ' (Destroyed)' : ' (Alive)'}`}
      aria-label={`${meta.label} ${destroyed ? 'destroyed' : 'alive'}`}
      className={`relative inline-flex items-center justify-center ${boxClass} rounded-md border transition-colors`}
      style={{
        borderColor: destroyed ? 'var(--ink-red)' : 'var(--paper-border)',
        backgroundColor: destroyed ? 'rgba(198, 40, 40, 0.08)' : 'var(--paper-card)',
        opacity: destroyed ? 0.72 : 1,
      }}
    >
      <UnitIcon type={type} className={iconClass} style={{ color }} />
      {destroyed && (
        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <motion.path
            d="M 5 26 Q 16 15 27 6"
            fill="none"
            stroke="var(--ink-red)"
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3 }}
          />
          <motion.path
            d="M 6 6 Q 16 17 26 26"
            fill="none"
            stroke="var(--ink-red)"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.25, delay: 0.12 }}
          />
        </svg>
      )}
    </div>
  );
}
