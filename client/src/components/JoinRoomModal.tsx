import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { DoorOpen, X } from 'lucide-react';

interface Props {
  initialCode?: string;
  busy: boolean;
  error: string | null;
  onSubmit: (roomCode: string) => void;
  onClose: () => void;
}

export const JoinRoomModal: React.FC<Props> = ({
  initialCode = '',
  busy,
  error,
  onSubmit,
  onClose,
}) => {
  const [code, setCode] = useState(initialCode.toUpperCase());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 4) return;
    onSubmit(code.trim().toUpperCase());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="casino-panel w-full max-w-md rounded-3xl p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-[0.14em] text-gold-gradient">
            JOIN TABLE
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex h-8 w-8 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-[#bfb19b]">
          Enter the 6-character invitation code shared by the host.
        </p>

        <input
          type="text"
          maxLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          placeholder="VV8K4M"
          autoFocus
          className="font-display mt-5 w-full rounded-xl border border-[#d4af37]/45 bg-black/60 px-4 py-4 text-center text-3xl font-bold tracking-[0.35em] text-[#f3dc8a] outline-none focus:border-[#fff3c4]"
        />

        {error && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex-1 rounded-xl py-3 text-xs font-semibold uppercase tracking-wider text-[#d8cbb5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || code.length < 4}
            className="btn-crimson flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-45"
          >
            <DoorOpen className="h-4 w-4" />
            Enter Room
          </button>
        </div>
      </motion.form>
    </div>
  );
};
