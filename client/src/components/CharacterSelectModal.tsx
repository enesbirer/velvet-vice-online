import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CHARACTERS, CharacterExpression, CharacterId } from '@velvet-vice/shared';
import { X } from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';

interface Props {
  selectedId: CharacterId;
  takenIds?: CharacterId[];
  onSelect: (id: CharacterId) => void;
  onClose: () => void;
}

const EXPRESSIONS: CharacterExpression[] = [
  'idle',
  'confident',
  'nervous',
  'laughing',
  'angry',
  'surprised',
  'victory',
  'defeat',
];

export const CharacterSelectModal: React.FC<Props> = ({
  selectedId,
  takenIds = [],
  onSelect,
  onClose,
}) => {
  const [previewId, setPreviewId] = useState<CharacterId>(selectedId);
  const [previewExpr, setPreviewExpr] = useState<CharacterExpression>('confident');
  const activeChar = CHARACTERS.find((c) => c.id === previewId) || CHARACTERS[0];
  const isTaken = takenIds.includes(previewId) && previewId !== selectedId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="casino-panel relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d4af37]/20 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-[0.14em] text-gold-gradient">
              KARAKTER SEÇİMİ
            </h2>
            <p className="text-xs text-[#c2b59f]">
              Altı özgün Velvet Vice karakterinden birini seç.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          {/* Grid of 6 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:col-span-7">
            {CHARACTERS.map((char) => {
              const taken = takenIds.includes(char.id) && char.id !== selectedId;
              const isCurrent = char.id === previewId;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    setPreviewId(char.id);
                    setPreviewExpr(char.signatureExpression);
                  }}
                  className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                    isCurrent
                      ? 'border-[#f3dc8a] bg-[#5e0d1e]/35 shadow-[0_0_20px_rgba(212,175,55,0.25)]'
                      : 'border-[#d4af37]/20 bg-black/40 hover:border-[#d4af37]/50'
                  } ${taken ? 'opacity-50' : ''}`}
                >
                  <CharacterAvatar
                    characterId={char.id}
                    expression={isCurrent ? previewExpr : char.signatureExpression}
                    size="md"
                    active={isCurrent}
                  />
                  <div className="font-display mt-2.5 text-sm font-bold text-[#fff2d9]">
                    {char.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-[#d4af37]/85">
                    {taken ? 'Alındı' : char.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Preview Panel */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-[#d4af37]/25 bg-black/45 p-5 text-center md:col-span-5">
            <div>
              <CharacterAvatar
                characterId={activeChar.id}
                expression={previewExpr}
                size="xl"
                active
                className="mx-auto"
              />
              <h3 className="font-display mt-4 text-2xl font-bold text-[#fff4de]">
                {activeChar.name}
              </h3>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af37]">
                {activeChar.title}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[#cfc2ad]">
                {activeChar.description}
              </p>

              {/* Expression tester */}
              <div className="mt-4">
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#b5a58d]">
                  İfade Önizleme
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {EXPRESSIONS.map((expr) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => setPreviewExpr(expr)}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] capitalize transition ${
                        previewExpr === expr
                          ? 'border-[#f3dc8a] bg-[#d4af37]/20 text-[#fff3d6]'
                          : 'border-[#d4af37]/20 text-[#afa089] hover:text-white'
                      }`}
                    >
                      {expr}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isTaken}
              onClick={() => {
                onSelect(activeChar.id);
                onClose();
              }}
              className="btn-gold mt-5 w-full rounded-xl py-3 text-xs font-bold uppercase tracking-widest disabled:opacity-40"
            >
              {isTaken ? 'Başkası Tarafından Seçildi' : `${activeChar.name} Olarak Oyna`}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
