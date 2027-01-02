/* Khmer ornament (kbach), drawn in currentColor. All decorative. */

const PETAL = 'M0 -100 C5 -84 20 -74 20 -56 C20 -42 10 -34 0 -28 C-10 -34 -20 -42 -20 -56 C-20 -74 -5 -84 0 -100 Z';
const PETAL_INNER = 'M0 -84 C3 -75 10 -68 10 -57 C10 -50 5 -45 0 -41 C-5 -45 -10 -50 -10 -57 C-10 -68 -3 -75 0 -84 Z';
const steps = (count: number, offset = 0) => Array.from({ length: count }, (_, i) => offset + (360 / count) * i);

/** Phka chan: the round lotus medallion seen on temple ceilings. */
export function Rosette({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-104 -104 208 208" className={className} aria-hidden="true">
      <g fill="currentColor" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
        {steps(12, 15).map((a) => <path key={`b${a}`} d={PETAL} fillOpacity="0.1" transform={`rotate(${a})`} />)}
        {steps(12).map((a) => (
          <g key={`f${a}`} transform={`rotate(${a})`}>
            <path d={PETAL} fillOpacity="0.16" />
            <path d={PETAL_INNER} fillOpacity="0.5" strokeWidth="0.6" />
          </g>
        ))}
        {steps(8).map((a) => <path key={`c${a}`} d={PETAL} fillOpacity="0.35" transform={`rotate(${a}) scale(0.4)`} />)}
        <circle r="31" fill="none" />
        <circle r="9" fillOpacity="0.9" />
      </g>
    </svg>
  );
}

/** Points along one side of the gable, from the tip down to its end, with the outward angle. */
const GABLE = { x: [0, 10, 78, 138], y: [-96, -38, -52, 34] };
const FLAMES = Array.from({ length: 10 }, (_, i) => {
  const t = 0.1 + i * 0.094;
  const u = 1 - t;
  const at = (p: number[]) => u ** 3 * p[0] + 3 * u * u * t * p[1] + 3 * u * t * t * p[2] + t ** 3 * p[3];
  const slope = (p: number[]) => 3 * u * u * (p[1] - p[0]) + 6 * u * t * (p[2] - p[1]) + 3 * t * t * (p[3] - p[2]);
  const angle = (Math.atan2(slope(GABLE.y), slope(GABLE.x)) * 180) / Math.PI;
  // Rounded so the server and the browser render the same text.
  return `translate(${at(GABLE.x).toFixed(1)} ${at(GABLE.y).toFixed(1)}) rotate(${(angle * 0.75).toFixed(1)}) scale(${(0.72 + i * 0.045).toFixed(2)})`;
});
const FLAME = 'M-7 2 C-10 -7 -5 -12 -7 -25 C1 -20 9 -10 7 2 Z';

/** Haochang: a temple gable edged with flames, with a lotus inside. */
export function Gable({ className = '' }: { className?: string }) {
  const side = `M0 -96 C10 -38 78 -52 138 34`;
  const inner = `M0 -66 C12 -24 66 -34 112 34`;
  return (
    <svg viewBox="-172 -136 344 178" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {[1, -1].map((flip) => (
          <g key={flip} transform={`scale(${flip} 1)`}>
            <path d={side} strokeWidth="3.5" />
            <path d={inner} strokeWidth="1.4" />
            {FLAMES.map((transform) => <path key={transform} d={FLAME} transform={transform} fill="currentColor" stroke="none" />)}
            {/* The end turns up like a naga's head. */}
            <path d="M138 34 C154 38 166 24 156 10 C153 18 147 21 138 18" fill="currentColor" strokeWidth="2" />
          </g>
        ))}
        <path d="M0 -134 C4 -118 11 -112 0 -94 C-11 -112 -4 -118 0 -134 Z" fill="currentColor" stroke="none" />
        <path d="M-112 34 H112" strokeWidth="1.4" />
        {[-62, -31, 0, 31, 62].map((a) => (
          <g key={a} transform={`translate(0 33) rotate(${a}) scale(${a === 0 ? 0.74 : 0.62})`}>
            <path d="M0 -84 C6 -62 17 -48 15 -26 C13 -10 6 -3 0 0 C-6 -3 -13 -10 -15 -26 C-17 -48 -6 -62 0 -84 Z" fill="currentColor" fillOpacity="0.22" strokeWidth="2" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** A frieze of lotus petals. Set the colour with a text class. */
export function LotusBand({ className = '', down = false }: { className?: string; down?: boolean }) {
  return <div aria-hidden="true" className={`lotus-band ${down ? 'rotate-180' : ''} ${className}`} />;
}

/** Quarter medallions in the corners. The parent needs `relative overflow-hidden`. */
export function Corners({ className = '', size = 'h-36 w-36 sm:h-44 sm:w-44' }: { className?: string; size?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      {['left-0 top-0 -translate-x-1/2 -translate-y-1/2', 'right-0 top-0 translate-x-1/2 -translate-y-1/2',
        'bottom-0 left-0 -translate-x-1/2 translate-y-1/2', 'bottom-0 right-0 translate-x-1/2 translate-y-1/2',
      ].map((place) => <Rosette key={place} className={`absolute ${size} ${place}`} />)}
    </div>
  );
}

const KHMER = /[\u1780-\u17ff]/;
/** Moul is the traditional title script; it needs taller lines than Latin text. */
export const titleCls = (text: string) => (KHMER.test(text) ? 'khmer-title' : '');
