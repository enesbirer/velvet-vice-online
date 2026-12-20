import React from 'react';

interface Props {
  ambientGlow?: boolean;
  reducedMotion?: boolean;
}

const MOTES = [
  { left: '12%', top: '24%', size: 3, dur: '8s', delay: '0s' },
  { left: '24%', top: '68%', size: 2, dur: '10s', delay: '1.2s' },
  { left: '38%', top: '18%', size: 3, dur: '9s', delay: '0.6s' },
  { left: '54%', top: '32%', size: 2, dur: '11s', delay: '2.1s' },
  { left: '67%', top: '58%', size: 3, dur: '7.5s', delay: '0.8s' },
  { left: '79%', top: '22%', size: 2, dur: '9.5s', delay: '1.8s' },
  { left: '88%', top: '64%', size: 3, dur: '8.5s', delay: '0.4s' },
  { left: '46%', top: '76%', size: 2, dur: '10.5s', delay: '2.5s' },
];

export const CasinoBackground: React.FC<Props> = ({ ambientGlow = true, reducedMotion = false }) => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#090708]" aria-hidden="true">
      {/* Deep velvet room gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 25%, rgba(94, 13, 30, 0.32) 0%, rgba(20, 12, 16, 0.9) 55%, #070506 100%)',
        }}
      />

      {/* Subtle art-deco wall panels */}
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(90deg, #d4af37 1px, transparent 1px), linear-gradient(0deg, #d4af37 1px, transparent 1px)',
          backgroundSize: '120px 120px',
        }}
      />

      {/* Warm overhead lamp glow cone */}
      {ambientGlow && (
        <div
          className="absolute left-1/2 top-0 h-[75vh] w-[90vw] -translate-x-1/2"
          style={{
            background:
              'radial-gradient(ellipse 55% 65% at 50% 0%, rgba(245, 180, 72, 0.16) 0%, rgba(212, 175, 55, 0.05) 45%, transparent 78%)',
          }}
        />
      )}

      {/* Subtle hanging pendant lamp */}
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 origin-top"
        style={reducedMotion ? undefined : { animation: 'lampSway 11s ease-in-out infinite' }}
      >
        <div className="mx-auto h-10 w-[2px] bg-gradient-to-b from-[#3a2a14] to-[#d4af37]/80" />
        <div className="relative h-5 w-36 rounded-b-full border-b border-[#f3dc8a]/60 bg-gradient-to-b from-[#1e120a] via-[#3a2210] to-[#b58326] shadow-[0_8px_40px_rgba(245,158,11,0.45)]" />
      </div>

      {/* Left subtle neon crimson sign glint */}
      {ambientGlow && (
        <div
          className="absolute -left-24 top-1/4 h-72 w-72 rounded-full blur-[110px]"
          style={{
            background: 'rgba(159, 29, 53, 0.25)',
            animation: reducedMotion ? undefined : 'neonPulse 7s ease-in-out infinite',
          }}
        />
      )}

      {/* Right subtle emerald glint */}
      {ambientGlow && (
        <div
          className="absolute -right-24 bottom-1/4 h-72 w-72 rounded-full blur-[110px]"
          style={{
            background: 'rgba(16, 120, 88, 0.22)',
          }}
        />
      )}

      {/* Floating dust motes under lamp */}
      {!reducedMotion &&
        ambientGlow &&
        MOTES.map((m, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-[#f3dc8a]"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              animation: `floatSlow ${m.dur} ease-in-out infinite`,
              animationDelay: m.delay,
              boxShadow: '0 0 8px rgba(243, 220, 138, 0.7)',
            }}
          />
        ))}

      {/* Dark corner vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 75% at 50% 48%, transparent 35%, rgba(4, 3, 4, 0.88) 100%)',
        }}
      />
    </div>
  );
};
