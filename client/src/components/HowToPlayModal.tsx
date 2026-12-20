import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Dices, ShieldAlert, Spade, Users, X } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { DieFace } from './DiceView';

interface Props {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<Props> = ({ onClose }) => {
  const [tab, setTab] = useState<'deck' | 'dice' | 'rooms'>('deck');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="casino-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-[#d4af37]/20 px-6 py-4">
          <h2 className="font-display text-xl font-bold tracking-[0.14em] text-gold-gradient">
            HOUSE RULES
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[#d4af37]/15 px-6 py-3">
          {[
            { id: 'deck', label: "Liar's Deck", icon: Spade },
            { id: 'dice', label: "Liar's Dice", icon: Dices },
            { id: 'rooms', label: 'Rooms & Strikes', icon: Users },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as 'deck' | 'dice' | 'rooms')}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-[#7d142a] text-[#fff3d6]'
                  : 'text-[#bfb19b] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-[#f3dc8a]" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm leading-relaxed text-[#d9cebc]">
          {tab === 'deck' && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#d4af37]/20 bg-black/35 p-4">
                <PlayingCard size="sm" card={{ id: 'ex1', rank: 'Q', suit: 'hearts' }} highlight="target" />
                <PlayingCard size="sm" card={{ id: 'ex2', rank: 'JOKER', suit: 'wild' }} highlight="valid" />
                <PlayingCard size="sm" faceDown />
                <PlayingCard size="sm" card={{ id: 'ex3', rank: '7', suit: 'spades' }} highlight="invalid" />
              </div>
              <p>
                A custom <strong className="text-[#f3dc8a]">54-card deck</strong> holds 4 Kings, 4
                Queens, 4 Aces, 2 wild Jokers, and 40 bluff cards. Every active player starts with{' '}
                <strong>5 cards</strong>.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Each challenge cycle picks one target rank: <strong>King, Queen, or Ace</strong>.</li>
                <li>On your turn, play <strong>1–3 cards face-down</strong> claiming they all match the target rank.</li>
                <li>The next player may <strong>Accept &amp; Play</strong> their own cards, or press <strong>CHALLENGE</strong>.</li>
                <li>If every revealed card matches the target rank or is a <strong>Joker</strong>, the claim was truthful and the <em>challenger</em> takes 1 strike.</li>
                <li>If even one card does not match, the bluff is caught and the <em>bluffer</em> takes 1 strike.</li>
                <li>Hands refill automatically from the draw pile. Discards are reshuffled safely without recycling the active claim.</li>
              </ul>
            </>
          )}

          {tab === 'dice' && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#d4af37]/20 bg-black/35 p-4">
                <DieFace value={1} size="md" highlight="wild" />
                <DieFace value={4} size="md" highlight="match" />
                <DieFace value={4} size="md" highlight="match" />
                <DieFace value={6} size="md" />
              </div>
              <p>
                Every active player rolls <strong className="text-[#f3dc8a]">5 secret dice</strong>{' '}
                under a velvet cup. You can only see your own dice until someone calls a challenge.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li><strong>Ones (1) are wild</strong> and count toward bids on any other face (2–6).</li>
                <li>On your turn, either <strong>Raise the Bid</strong> (higher quantity, or same quantity with higher face) or <strong>Challenge</strong> the current bid.</li>
                <li>No passing is allowed.</li>
                <li>When challenged, all active cups lift simultaneously. If the real count equals or beats the bid, the <em>challenger</em> takes 1 strike; otherwise the <em>bidder</em> takes 1 strike.</li>
              </ul>
            </>
          )}

          {tab === 'rooms' && (
            <>
              <div className="flex items-start gap-3 rounded-2xl border border-[#d4af37]/25 bg-[#5e0d1e]/20 p-4">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#f3dc8a]" />
                <div className="text-xs text-[#e0d4c0]">
                  <strong>Server-Authoritative Fairness:</strong> Cards and dice are generated on
                  the server with cryptographic randomness. Clients never receive opponents&apos;
                  hidden hands or dice before a reveal.
                </div>
              </div>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Create a <strong>Private Room</strong> and share the 6-character code or invitation link with 2–4 friends.</li>
                <li>Use <strong>Quick Match</strong> to join an open public table automatically.</li>
                <li>Default elimination is <strong>2 strikes</strong> (hosts can choose 2 or 3).</li>
                <li>The last player standing wins the table. Disconnected players get a 90-second reconnection window.</li>
              </ul>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
