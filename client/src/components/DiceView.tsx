import React from 'react';
import { motion } from 'framer-motion';

interface DieProps {
  value: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlight?: 'match' | 'wild' | 'none';
  rolling?: boolean;
  delay?: number;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const SIZE_CLASSES = {
  xs: 'w-6 h-6 p-1 rounded',
  sm: 'w-9 h-9 p-1.5 rounded-md',
  md: 'w-12 h-12 p-2 rounded-lg',
  lg: 'w-14 h-14 p-2 rounded-xl',
};

export const DieFace: React.FC<DieProps> = ({
  value,
  size = 'md',
  highlight = 'none',
  rolling = false,
  delay = 0,
}) => {
  const pips = PIP_LAYOUTS[value] || [];

  const ringClass =
    highlight === 'match'
      ? 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.7)]'
      : highlight === 'wild'
        ? 'ring-2 ring-[#f3dc8a] shadow-[0_0_16px_rgba(243,220,138,0.75)]'
        : 'shadow-[0_6px_14px_rgba(0,0,0,0.65)]';

  return (
    <motion.div
      initial={rolling ? { rotate: -180, scale: 0.6 } : false}
      animate={
        rolling
          ? { rotate: [0, 180, 360], scale: [1, 1.08, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.55, delay, ease: 'easeOut' }}
      className={`grid grid-cols-3 grid-rows-3 place-items-center border ${
        value === 1
          ? 'border-[#d4af37]/80 bg-gradient-to-br from-[#2e1218] to-[#14070a]'
          : 'border-[#d8cbb2] bg-gradient-to-br from-[#fbf7ef] to-[#e2d4b8]'
      } ${SIZE_CLASSES[size]} ${ringClass}`}
      aria-label={`Die showing ${value}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const show = pips.includes(idx);
        return (
          <span
            key={idx}
            className={`block rounded-full ${
              size === 'xs' ? 'h-1 w-1' : size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'
            } ${
              !show
                ? 'opacity-0'
                : value === 1
                  ? 'bg-[#f3dc8a] shadow-[0_0_6px_rgba(243,220,138,0.9)]'
                  : 'bg-[#1a1314]'
            }`}
          />
        );
      })}
    </motion.div>
  );
};

export const DiceCupBadge: React.FC<{ count: number }> = ({ count }) => (
  <div className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/40 bg-[#1a0d10]/90 px-2.5 py-1 text-xs text-[#f3dc8a]">
    <span className="inline-block h-3 w-2.5 rounded-t-sm rounded-b-[2px] border border-[#d4af37]/70 bg-gradient-to-b from-[#6d1024] to-[#2e0710]" />
    <span className="font-semibold">{count}</span>
  </div>
);
