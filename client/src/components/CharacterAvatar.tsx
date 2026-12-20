import React from 'react';
import { motion } from 'framer-motion';
import { CHARACTER_MAP, CharacterExpression, CharacterId } from '@velvet-vice/shared';

interface Props {
  characterId: CharacterId;
  expression?: CharacterExpression;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  active?: boolean;
  eliminated?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-10 h-10',
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
  xl: 'w-40 h-40',
};

/**
 * Renders distinct original layered SVG portraits for each of the 6 Velvet Vice characters
 * with reactive facial expressions (idle, confident, nervous, laughing, angry, surprised,
 * challenged, victory, defeat).
 */
export const CharacterAvatar: React.FC<Props> = ({
  characterId,
  expression = 'idle',
  size = 'md',
  active = false,
  eliminated = false,
  className = '',
}) => {
  const profile = CHARACTER_MAP[characterId];

  const getMotionProps = () => {
    if (eliminated) return { scale: 0.94, opacity: 0.55 };
    switch (expression) {
      case 'laughing':
      case 'victory':
        return { y: [0, -4, 0], rotate: [0, -2, 2, 0] };
      case 'nervous':
      case 'challenged':
        return { x: [0, -2, 2, -1, 1, 0] };
      case 'angry':
        return { scale: [1, 1.04, 1] };
      case 'surprised':
        return { y: [0, -6, 0], scale: [1, 1.06, 1] };
      case 'defeat':
        return { y: 3, rotate: -3 };
      default:
        return { y: [0, -1.5, 0] };
    }
  };

  const renderExpressionFace = (skinTone: string, lipColor: string, eyeColor: string, browColor: string) => {
    const isAngry = expression === 'angry';
    const isSurprised = expression === 'surprised' || expression === 'challenged';
    const isLaughing = expression === 'laughing' || expression === 'victory';
    const isNervous = expression === 'nervous';
    const isDefeat = expression === 'defeat';
    const isConfident = expression === 'confident';

    return (
      <g>
        {/* Neck & Face */}
        <rect x="42" y="64" width="16" height="14" rx="4" fill={skinTone} />
        <ellipse cx="50" cy="49" rx="17" ry="20" fill={skinTone} />
        {/* Subtle jaw shadow */}
        <path
          d="M35 55 Q50 70 65 55 Q58 69 50 69 Q42 69 35 55Z"
          fill="rgba(0,0,0,0.1)"
        />

        {/* Eyebrows */}
        {isAngry ? (
          <>
            <path d="M38 41 L46 44" stroke={browColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M62 41 L54 44" stroke={browColor} strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : isSurprised ? (
          <>
            <path d="M38 39 Q42 36 46 39" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M54 39 Q58 36 62 39" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        ) : isNervous || isDefeat ? (
          <>
            <path d="M38 42 Q42 40 46 39" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M54 39 Q58 40 62 42" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        ) : isConfident ? (
          <>
            <path d="M38 42 Q42 41 46 42" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M54 40 Q58 38 62 41" stroke={browColor} strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M38 42 Q42 40 46 42" stroke={browColor} strokeWidth="1.9" fill="none" strokeLinecap="round" />
            <path d="M54 42 Q58 40 62 42" stroke={browColor} strokeWidth="1.9" fill="none" strokeLinecap="round" />
          </>
        )}

        {/* Eyes */}
        {isLaughing ? (
          <>
            <path d="M39 46 Q42.5 43 46 46" stroke="#1b1414" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M54 46 Q57.5 43 61 46" stroke="#1b1414" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </>
        ) : isDefeat ? (
          <>
            <path d="M40 45 L45 48 M45 45 L40 48" stroke="#1b1414" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M55 45 L60 48 M60 45 L55 48" stroke="#1b1414" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="42.5" cy="46.5" rx={isSurprised ? 3.2 : 2.8} ry={isSurprised ? 3 : 2.2} fill="#f9f5ef" />
            <ellipse cx="57.5" cy="46.5" rx={isSurprised ? 3.2 : 2.8} ry={isSurprised ? 3 : 2.2} fill="#f9f5ef" />
            <circle cx={isNervous ? 43.3 : 42.5} cy="46.5" r={isSurprised ? 1.5 : 1.7} fill={eyeColor} />
            <circle cx={isNervous ? 58.3 : 57.5} cy="46.5" r={isSurprised ? 1.5 : 1.7} fill={eyeColor} />
            <circle cx="43.1" cy="45.8" r="0.6" fill="#fff" />
            <circle cx="58.1" cy="45.8" r="0.6" fill="#fff" />
          </>
        )}

        {/* Nose */}
        <path d="M50 48 L48.8 54 L51.5 54" stroke="rgba(0,0,0,0.22)" strokeWidth="1.2" fill="none" strokeLinecap="round" />

        {/* Sweat drop when nervous/challenged */}
        {(isNervous || expression === 'challenged') && (
          <path d="M64 41 Q67 45 64 47 Q61 45 64 41Z" fill="#7dd3fc" opacity="0.9" />
        )}

        {/* Mouth */}
        {isLaughing ? (
          <path d="M43 58 Q50 66 57 58 Z" fill="#4a1019" stroke={lipColor} strokeWidth="1.2" />
        ) : isSurprised ? (
          <ellipse cx="50" cy="60" rx="3.5" ry="4" fill="#4a1019" stroke={lipColor} strokeWidth="1.2" />
        ) : isAngry ? (
          <path d="M44 61 Q50 57 56 61" stroke={lipColor} strokeWidth="2.1" fill="none" strokeLinecap="round" />
        ) : isNervous ? (
          <path d="M44 60 Q47 58 50 60 Q53 62 56 59.5" stroke={lipColor} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        ) : isDefeat ? (
          <path d="M44 62 Q50 57.5 56 62" stroke={lipColor} strokeWidth="2" fill="none" strokeLinecap="round" />
        ) : isConfident ? (
          <path d="M44 58.5 Q51 62 57 57.2" stroke={lipColor} strokeWidth="2" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M45 58.5 Q50 61.5 55 58.5" stroke={lipColor} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}
      </g>
    );
  };

  const renderCharacterArt = () => {
    switch (characterId) {
      case 'vesper':
        return (
          <g>
            {/* Back platinum hair */}
            <path d="M27 42 Q26 22 50 18 Q74 22 73 42 L76 74 Q64 78 50 74 Q36 78 24 74 Z" fill="#e8dcc0" />
            {/* Burgundy tailored suit */}
            <path d="M18 100 L28 74 L50 82 L72 74 L82 100 Z" fill="#6b1025" />
            <path d="M42 74 L50 96 L58 74 Z" fill="#f3e6cf" />
            <path d="M28 74 L50 95 L42 74 Z" fill="#8f1833" />
            <path d="M72 74 L50 95 L58 74 Z" fill="#8f1833" />
            {/* Gold collar pin & earrings */}
            {renderExpressionFace('#f2d4c2', '#a8223d', '#3b5249', '#b8a27a')}
            <circle cx="32.5" cy="55" r="2.2" fill="#d4af37" />
            <circle cx="67.5" cy="55" r="2.2" fill="#d4af37" />
            {/* Swept platinum bangs */}
            <path d="M31 44 Q33 20 55 21 Q69 23 70 43 Q60 28 45 31 Q36 33 31 44Z" fill="#f5ecd4" />
            <path d="M49 84 L51 84 L50 88 Z" fill="#d4af37" />
          </g>
        );
      case 'dante':
        return (
          <g>
            {/* Black pinstripe suit */}
            <path d="M16 100 L27 72 L50 80 L73 72 L84 100 Z" fill="#18181f" />
            <path d="M31 75 L31 100 M39 78 L39 100 M61 78 L61 100 M69 75 L69 100" stroke="#475569" strokeWidth="0.7" opacity="0.5" />
            <path d="M42 72 L50 94 L58 72 Z" fill="#e5e7eb" />
            <path d="M48 76 L52 76 L53 96 L50 99 L47 96 Z" fill="#0f172a" />
            <circle cx="50" cy="83" r="1.4" fill="#cbd5e1" />
            {renderExpressionFace('#e4bda4', '#9c665a', '#334155', '#1e1b18')}
            {/* Slicked-back dark hair */}
            <path d="M31 44 Q29 22 50 18 Q71 22 69 44 Q64 29 50 28 Q36 29 31 44Z" fill="#15151a" />
            <path d="M38 24 Q50 20 62 24" stroke="#475569" strokeWidth="1.2" fill="none" opacity="0.6" />
          </g>
        );
      case 'ruby':
        return (
          <g>
            {/* Short crimson hair back */}
            <path d="M27 48 Q26 20 50 19 Q74 20 73 48 L70 60 L30 60 Z" fill="#9f1239" />
            {/* Leather jacket + dark red top */}
            <path d="M16 100 L27 72 L50 78 L73 72 L84 100 Z" fill="#1f1f23" />
            <path d="M40 73 L50 96 L60 73 Z" fill="#881337" />
            <path d="M27 72 L45 96 L38 72 Z" fill="#2d2d34" />
            <path d="M73 72 L55 96 L62 72 Z" fill="#2d2d34" />
            <circle cx="34" cy="80" r="1.2" fill="#d4af37" />
            <circle cx="66" cy="80" r="1.2" fill="#d4af37" />
            {renderExpressionFace('#f1ccb8', '#b91c46', '#6b1d2f', '#7f1d1d')}
            {/* Spiky asymmetric crimson bangs */}
            <path d="M30 43 L34 25 L45 20 L62 22 L71 39 L63 32 L54 34 L46 27 L38 35 Z" fill="#e11d48" />
          </g>
        );
      case 'viktor':
        return (
          <g>
            {/* Broad dark emerald formal suit */}
            <path d="M10 100 L20 69 L50 77 L80 69 L90 100 Z" fill="#064e3b" />
            <path d="M41 71 L50 93 L59 71 Z" fill="#0f172a" />
            <path d="M20 69 L45 95 L37 70 Z" fill="#043326" />
            <path d="M80 69 L55 95 L63 70 Z" fill="#043326" />
            <path d="M48 75 L52 75 L50 86 Z" fill="#d4af37" />
            {renderExpressionFace('#d9b193', '#8c5d4c', '#1e293b', '#33241c')}
            {/* Shaved head subtle highlight & strong brow shadow */}
            <ellipse cx="46" cy="31" rx="8" ry="3.5" fill="rgba(255,255,255,0.22)" />
            {/* Short neatly trimmed beard */}
            <path d="M35 55 Q50 72 65 55 Q62 68 50 69 Q38 68 35 55Z" fill="#2c221d" opacity="0.55" />
          </g>
        );
      case 'celeste':
        return (
          <g>
            {/* Long flowing black hair */}
            <path d="M22 44 Q24 16 50 16 Q76 16 78 44 L84 96 L16 96 Z" fill="#0f0d14" />
            {/* Emerald velvet evening dress */}
            <path d="M22 100 L30 76 L50 86 L70 76 L78 100 Z" fill="#05644a" />
            <path d="M30 76 L50 86 L70 76" stroke="#d4af37" strokeWidth="1.6" fill="none" />
            {/* Gold necklace */}
            <path d="M40 72 Q50 80 60 72" stroke="#e6c25b" strokeWidth="1.5" fill="none" />
            <circle cx="50" cy="77" r="2.2" fill="#d4af37" />
            {renderExpressionFace('#edd0c2', '#8f1f3a', '#065f46', '#18131d')}
            {/* Center-parted sleek hair */}
            <path d="M31 48 Q30 22 50 20 Q46 31 31 48Z" fill="#17141f" />
            <path d="M69 48 Q70 22 50 20 Q54 31 69 48Z" fill="#17141f" />
            <circle cx="32.5" cy="54" r="1.8" fill="#e6c25b" />
            <circle cx="67.5" cy="54" r="1.8" fill="#e6c25b" />
          </g>
        );
      case 'nico':
      default:
        return (
          <g>
            {/* Rolled-up white sleeves + blue waistcoat */}
            <path d="M16 100 L28 74 L50 80 L72 74 L84 100 Z" fill="#f1f5f9" />
            <path d="M28 74 L50 81 L72 74 L74 100 L26 100 Z" fill="#1e3a8a" />
            <path d="M43 74 L50 87 L57 74 Z" fill="#e2e8f0" />
            <path d="M46 77 L50 80 L54 77 L50 83 Z" fill="#3b82f6" />
            <circle cx="50" cy="90" r="1.3" fill="#d4af37" />
            <circle cx="50" cy="96" r="1.3" fill="#d4af37" />
            {renderExpressionFace('#ebd0bc', '#a8675c', '#2563eb', '#2a1c17')}
            {/* Curly dark hair */}
            <circle cx="37" cy="28" r="8" fill="#231915" />
            <circle cx="48" cy="23" r="9" fill="#231915" />
            <circle cx="60" cy="26" r="8" fill="#231915" />
            <circle cx="32" cy="36" r="6" fill="#231915" />
            <circle cx="67" cy="35" r="6" fill="#231915" />
          </g>
        );
    }
  };

  return (
    <motion.div
      animate={getMotionProps()}
      transition={{
        duration: expression === 'idle' ? 3.2 : 0.45,
        repeat: expression === 'idle' ? Infinity : 0,
        ease: 'easeInOut',
      }}
      className={`relative shrink-0 overflow-hidden rounded-full border-2 ${SIZE_MAP[size]} ${
        active
          ? 'border-[#f3dc8a] shadow-[0_0_24px_rgba(243,220,138,0.65)]'
          : 'border-[#d4af37]/50 shadow-[0_8px_24px_rgba(0,0,0,0.7)]'
      } ${eliminated ? 'grayscale' : ''} ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 30%, ${profile.accentColor}66 0%, #140f12 75%)`,
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={profile.name}>
        {renderCharacterArt()}
      </svg>

      {eliminated && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55">
          <span className="font-display text-[10px] font-bold tracking-widest text-red-400">
            OUT
          </span>
        </div>
      )}
    </motion.div>
  );
};
