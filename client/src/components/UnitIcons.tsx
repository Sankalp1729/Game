import type { CSSProperties } from 'react';
import { UNIT_META, type UnitType } from '@injured-destroyed/shared';

interface IconProps {
  className?: string;
  style?: CSSProperties;
}

export function SubmarineIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* Periscope + conning tower */}
      <path d="M12 5v2.5M12 5h2.2" />
      <path d="M9 11V8.2c0-.4.3-.7.7-.7h3.6c.4 0 .7.3.7.7V11" />
      {/* Hull */}
      <path d="M4.5 14c0-2 2.4-3.2 7.5-3.2s7.5 1.2 7.5 3.2-2.4 3.2-7.5 3.2S4.5 16 4.5 14Z" />
      {/* Propeller */}
      <path d="M3 12v4M4.5 14H3" />
      {/* Portholes */}
      <circle cx="9.5" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="13" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16.2" cy="14" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TankIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* Cannon barrel */}
      <path d="M15 9.5h6.5" />
      {/* Turret */}
      <path d="M7.5 12V8.8c0-.5.4-.8.9-.8h5.2c.6 0 1 .4 1.2.9L15.4 12" />
      {/* Treads */}
      <rect x="3" y="12.5" width="17" height="5.5" rx="2.75" />
      <circle cx="6.5" cy="15.25" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="15.25" r="1" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="15.25" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FirefighterIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* Flame crest inside classic firefighter helmet */}
      <path d="M5.5 15c0-4.2 2.8-7.5 6.5-7.5S18.5 10.8 18.5 15" />
      {/* Brim curving lower at rear */}
      <path d="M3.5 15.2c2.5 1.1 5.4 1.5 8.5 1.5 3.6 0 6.5-.5 8.5-1.5" />
      {/* Front badge shield */}
      <path d="M10.3 10.2h3.4v2.6c0 1.2-.8 2-1.7 2.4-.9-.4-1.7-1.2-1.7-2.4v-2.6Z" />
      {/* Top comb ridge */}
      <path d="M12 4.5v3" />
    </svg>
  );
}

export function ArmyIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* Shield + military chevron & star emblem */}
      <path d="M12 3.5 19 6.2v5.4c0 4.4-2.9 7.8-7 9-4.1-1.2-7-4.6-7-9V6.2L12 3.5Z" />
      <path d="M8.5 13.5 12 10.5l3.5 3" />
      <path d="M8.5 16.5 12 13.5l3.5 3" />
    </svg>
  );
}

export function UnitIcon({
  type,
  className = 'w-5 h-5',
  style,
}: IconProps & { type: UnitType }) {
  switch (type) {
    case 'submarine':
      return <SubmarineIcon className={className} style={style} />;
    case 'tank':
      return <TankIcon className={className} style={style} />;
    case 'firefighter':
      return <FirefighterIcon className={className} style={style} />;
    case 'army':
      return <ArmyIcon className={className} style={style} />;
  }
}

export function DecoyMaskIcon({ className = 'w-5 h-5', style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d="M4 9c3.5-2 6.5-2 8-1 1.5-1 4.5-1 8 1-1 5.5-3.8 8-8 8s-7-2.5-8-8Z" />
      <path d="M8.5 11.5h2M13.5 11.5h2" />
    </svg>
  );
}

export function getUnitLabel(type: UnitType): string {
  return UNIT_META[type].label;
}

