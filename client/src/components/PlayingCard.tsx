import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardSuit } from '@velvet-vice/shared';

interface Props {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  onClick?: () => void;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlight?: 'valid' | 'invalid' | 'target' | 'none';
  disabled?: boolean;
  className?: string;
}

const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  wild: '★',
};

const SIZE_CLASSES = {
  xs: 'w-10 h-14 text-[10px] rounded-md',
  sm: 'w-14 h-20 text-xs rounded-lg',
  md: 'w-20 h-28 text-sm rounded-xl',
  lg: 'w-24 h-36 text-base rounded-xl',
};

export const PlayingCard: React.FC<Props> = ({
  card,
  faceDown = false,
  selected = false,
  onClick,
  size = 'md',
  highlight = 'none',
  disabled = false,
  className = '',
}) => {
  const isRed = card?.suit === 'hearts' || card?.suit === 'diamonds';
  const isJoker = card?.rank === 'JOKER';

  const borderStyle =
    highlight === 'valid'
      ? 'ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.65)]'
      : highlight === 'invalid'
        ? 'ring-2 ring-red-500 shadow-[0_0_20px_rgba(239,68,68,0.75)]'
        : highlight === 'target'
          ? 'ring-2 ring-[#f3dc8a] shadow-[0_0_20px_rgba(243,220,138,0.6)]'
          : selected
            ? 'ring-2 ring-[#f3dc8a] shadow-[0_12px_28px_rgba(212,175,55,0.55)]'
            : 'shadow-[0_6px_16px_rgba(0,0,0,0.55)]';

  if (faceDown || !card) {
    return (
      <div
        className={`relative select-none overflow-hidden border border-[#d4af37]/60 bg-gradient-to-br from-[#5e0d1e] via-[#340712] to-[#1a0409] ${SIZE_CLASSES[size]} ${borderStyle} ${className}`}
      >
        <div className="absolute inset-1 rounded border border-[#d4af37]/40 opacity-80" />
        <div className="absolute inset-2 flex items-center justify-center rounded border border-[#d4af37]/20">
          <span className="font-display text-xs font-bold tracking-widest text-[#d4af37]/80">
            VV
          </span>
        </div>
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      whileHover={onClick && !disabled ? { y: selected ? -18 : -10, scale: 1.03 } : undefined}
      whileTap={onClick && !disabled ? { scale: 0.96 } : undefined}
      animate={{ y: selected ? -16 : 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`relative flex select-none flex-col justify-between overflow-hidden border p-1.5 text-left ${
        isJoker
          ? 'border-[#d4af37] bg-gradient-to-br from-[#23140b] via-[#3a1622] to-[#120b0e] text-[#f3dc8a]'
          : 'border-[#c8b89a] bg-gradient-to-br from-[#faf6ee] via-[#f2ead9] to-[#e4d7bf]'
      } ${SIZE_CLASSES[size]} ${borderStyle} ${
        onClick && !disabled ? 'cursor-pointer' : 'cursor-default'
      } ${className}`}
    >
      {/* Top corner */}
      <div
        className={`flex flex-col items-start leading-none font-bold ${
          isJoker ? 'text-[#f3dc8a]' : isRed ? 'text-[#a3162b]' : 'text-[#181416]'
        }`}
      >
        <span className="font-display text-[0.9em]">{isJoker ? 'J' : card.rank}</span>
        <span className="text-[0.85em]">{SUIT_SYMBOL[card.suit]}</span>
      </div>

      {/* Center emblem */}
      <div
        className={`self-center text-center ${
          isJoker ? 'text-[#f3dc8a]' : isRed ? 'text-[#a3162b]' : 'text-[#181416]'
        }`}
      >
        {isJoker ? (
          <div className="flex flex-col items-center">
            <span className="text-xl leading-none">♛</span>
            <span className="font-display text-[0.55em] tracking-widest">WILD</span>
          </div>
        ) : (
          <span className="text-2xl leading-none drop-shadow-sm">{SUIT_SYMBOL[card.suit]}</span>
        )}
      </div>

      {/* Bottom corner rotated */}
      <div
        className={`flex rotate-180 flex-col items-start leading-none font-bold ${
          isJoker ? 'text-[#f3dc8a]' : isRed ? 'text-[#a3162b]' : 'text-[#181416]'
        }`}
      >
        <span className="font-display text-[0.9em]">{isJoker ? 'J' : card.rank}</span>
        <span className="text-[0.85em]">{SUIT_SYMBOL[card.suit]}</span>
      </div>
    </motion.button>
  );
};
