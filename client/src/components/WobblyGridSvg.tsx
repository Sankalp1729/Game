import { useMemo } from 'react';

function jitter(seed: number, amplitude: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * amplitude;
}

export function WobblyGridSvg({ cols = 12, rows = 10 }: { cols?: number; rows?: number }) {
  const width = cols * 100;
  const height = rows * 100;

  const paths = useMemo(() => {
    const out: { d: string; key: string; outer: boolean }[] = [];

    // Vertical hand-drawn lines
    for (let c = 0; c <= cols; c++) {
      const x = c * 100;
      const outer = c === 0 || c === cols;
      const segments: string[] = [`M ${x + jitter(c * 17 + 1, 1.4)} 0`];
      for (let r = 1; r <= rows; r++) {
        const yMid = (r - 0.5) * 100;
        const yEnd = r * 100;
        const jMid = jitter(c * 31 + r * 7, 2.1);
        const jEnd = jitter(c * 19 + r * 11, 1.4);
        segments.push(`Q ${x + jMid} ${yMid}, ${x + jEnd} ${yEnd}`);
      }
      out.push({ key: `v-${cols}-${rows}-${c}`, d: segments.join(' '), outer });
    }

    // Horizontal hand-drawn lines
    for (let r = 0; r <= rows; r++) {
      const y = r * 100;
      const outer = r === 0 || r === rows;
      const segments: string[] = [`M 0 ${y + jitter(r * 23 + 3, 1.4)}`];
      for (let c = 1; c <= cols; c++) {
        const xMid = (c - 0.5) * 100;
        const xEnd = c * 100;
        const jMid = jitter(r * 41 + c * 13, 2.1);
        const jEnd = jitter(r * 29 + c * 5, 1.4);
        segments.push(`Q ${xMid} ${y + jMid}, ${xEnd} ${y + jEnd}`);
      }
      out.push({ key: `h-${cols}-${rows}-${r}`, d: segments.join(' '), outer });
    }

    return out;
  }, [cols, rows]);

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible"
    >
      {paths.map((p) => (
        <path
          key={p.key}
          d={p.d}
          fill="none"
          stroke={p.outer ? 'var(--ink-primary)' : 'var(--ink-blue)'}
          strokeOpacity={p.outer ? 0.65 : 0.34}
          strokeWidth={p.outer ? 2.6 : 1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
