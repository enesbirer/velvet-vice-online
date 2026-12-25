import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Coins, Dices, Layers, ShieldAlert, Spade, X } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { DieFace } from './DiceView';

interface Props {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<Props> = ({ onClose }) => {
  const [tab, setTab] = useState<'deck' | 'dice' | 'pisti' | 'blackjack' | 'poker' | 'bluff'>('deck');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="casino-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-[#d4af37]/20 px-6 py-4">
          <h2 className="font-display text-xl font-bold tracking-[0.14em] text-gold-gradient">
            OYUN KURALLARI
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#d4af37]/15 px-6 py-3">
          {[
            { id: 'deck', label: 'Yalancı Deste', icon: Spade },
            { id: 'dice', label: 'Yalancı Zar', icon: Dices },
            { id: 'pisti', label: 'Pişti', icon: Layers },
            { id: 'blackjack', label: 'Blackjack (21)', icon: Coins },
            { id: 'poker', label: 'Poker', icon: Spade },
            { id: 'bluff', label: 'Blöf', icon: Layers },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as 'deck' | 'dice' | 'pisti' | 'blackjack' | 'poker' | 'bluff')}
              className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
                Özel <strong className="text-[#f3dc8a]">54 kartlık destede</strong> 4 Papaz, 4 Kız,
                4 As, 2 joker ve 40 blöf kartı bulunur. Her oyuncuya <strong>5 kart</strong> dağıtılır.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Her tur bir hedef kart seçilir: <strong>Papaz (K), Kız (Q) veya As (A)</strong>.</li>
                <li>Sıran geldiğinde <strong>1–3 kartı kapalı</strong> atıp hepsinin hedef kart olduğunu iddia edersin.</li>
                <li>Sonraki oyuncu isterse kendi kartını oynayarak kabul eder, isterse <strong>İTİRAZ ET</strong> der.</li>
                <li>Açılan tüm kartlar hedef kart veya <strong>Joker</strong> ise iddia doğrudur; itiraz eden 1 ceza alır.</li>
                <li>Bir tane bile farklı kart varsa blöf yakalanır ve atan oyuncu 1 ceza alır.</li>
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
                Her oyuncunun kabının altında <strong className="text-[#f3dc8a]">5 gizli zar</strong>{' '}
                bulunur. <strong>Bir (1) zarları jokerdir</strong> ve diğer sayılar için sayılır.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Sıran geldiğinde teklifi yükselt (daha yüksek adet veya aynı adette daha yüksek sayı) ya da <strong>İTİRAZ ET</strong>.</li>
                <li>İtirazda tüm kaplar aynı anda açılır. Gerçek sayı teklifi karşılıyorsa itiraz eden, karşılamıyorsa teklif veren 1 ceza alır.</li>
              </ul>
            </>
          )}

          {tab === 'pisti' && (
            <>
              <p>
                Standart <strong className="text-[#f3dc8a]">52 kartlık deste</strong> (jokersiz) ile{' '}
                <strong>2 kişi (bireysel)</strong> veya <strong>4 kişi (karşılıklı eşli takım)</strong> oynanır.
                Hedef: <strong>101 puan</strong>.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Başlangıçta ortaya 4 kart konur (en üstteki açık) ve her oyuncuya 4 kart dağıtılır.</li>
                <li>Yerdeki en üst kartla aynı değerde bir kart veya herhangi bir <strong>Vale (J)</strong> atarak ortadaki kartları toplarsın.</li>
                <li>Yerde yalnızca 1 kart varken aynı değerdeki kartla alırsan <strong>Pişti (+10)</strong>, Vale ile Vale alırsan <strong>Vale Pişti (+20)</strong> sayılır.</li>
                <li>Puanlama: Her As <strong>1</strong>, her Vale <strong>1</strong>, Sinek 2 <strong>2</strong>, Karo 10 <strong>3</strong>, en çok kart toplayan <strong>3</strong> puan.</li>
                <li>Eller bittiğinde destede kart varsa yeniden 4&apos;er kart dağıtılır. El sonunda yerde kalan kartları son toplayan alır.</li>
              </ul>
            </>
          )}

          {tab === 'blackjack' && (
            <>
              <p>
                2–4 gerçek oyuncu otomatik <strong className="text-[#f3dc8a]">Krupiyeye (Dealer)</strong>{' '}
                karşı <strong>yalnızca sanal fişlerle</strong> (başlangıç 1000, min bahis 10) oynar.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>As 1 veya 11, J/Q/K 10, sayı kartları kendi değerindedir.</li>
                <li>İlk iki kartta 21 doğal <strong>Blackjack</strong> sayılır ve <strong>3:2</strong> öder.</li>
                <li>Hamleler: <strong>Hit</strong> (kart çek), <strong>Stand</strong> (dur), <strong>Double Down</strong> (bahsi 2x yapıp tek kart çek), <strong>Split</strong> (aynı değerde iki kartı iki ele böl; bölünen Aslara tek kart verilir).</li>
                <li>Krupiye <strong>17 ve üzerinde (Soft 17 dahil)</strong> durur. Eşitlikte <strong>Push</strong> (bahis iade) uygulanır.</li>
                <li>Bahis seçenekleri: 10, 25, 50, 100, 250 ve <strong>1000</strong> sanal fiş. Bakiyesi minimum bahsin altına düşen oyuncu elenir ve izleyici olur.</li>
              </ul>
            </>
          )}

          {tab === 'poker' && (
            <>
              <p>
                2–4 oyuncu <strong className="text-[#f3dc8a]">Texas Hold&apos;em</strong> kurallarıyla
                sanal fişlerle mücadele eder (başlangıç 1000, blind 10/20).
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Her oyuncuya 2 kapalı kart, masaya sırasıyla Flop (3), Turn (1) ve River (1) açılır.</li>
                <li>Hamleler: <strong>Check, Bet, Call, Raise, Fold ve All-in</strong>.</li>
                <li>Tüm el sıralamaları (Royal Flush&apos;tan Yüksek Karta kadar), eşitlikte pot paylaşımı ve All-in <strong>Side Pot</strong> hesaplamaları sunucuda yapılır.</li>
              </ul>
            </>
          )}

          {tab === 'bluff' && (
            <>
              <p>
                Geleneksel <strong className="text-[#f3dc8a]">52 kartlık Blöf</strong> (jokersiz).
                Kartlar 2–4 oyuncuya eşit dağıtılır.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#cfc2ad]">
                <li>Değer sırası <strong>A → 2 → 3 → … → 10 → J → Q → K → A</strong> şeklinde döner.</li>
                <li>Sıran geldiğinde 1 veya daha fazla kartı kapalı atıp istenen değerde olduğunu beyan edersin.</li>
                <li>Sıradaki oyuncu <strong>Blöf!</strong> derse yalnızca son atılan kartlar açılır. Blöf çıktıysa atan, doğruysa itiraz eden tüm orta yığını eline alır.</li>
                <li>Son kartını atan oyuncu itiraz edilmezse veya doğru çıkarsa oyunu kazanır.</li>
              </ul>
            </>
          )}

          <div className="flex items-start gap-3 rounded-2xl border border-[#d4af37]/25 bg-[#5e0d1e]/20 p-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#f3dc8a]" />
            <div className="text-[11px] text-[#e0d4c0]">
              Tüm kart dağıtımı, zar atışı, puan ve sanal fiş hesaplamaları sunucu tarafında güvenli
              rastgelelikle doğrulanır. Gerçek para veya bahis içermez.
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
