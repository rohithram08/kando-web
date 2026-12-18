// src/store/srsStore.ts
// Centralized store for managing user's SRS cards, deck membership, and intake operations.

import { create } from 'zustand';
import { getAllCards, addCard, getDueCardCount } from '../api/srs';
import { useProgressStore } from './progressStore';
import { useAuthStore } from './authStore';
import toast from 'react-hot-toast';

const GUEST_SRS_KEY = 'nihongo_guest_srs_deck';

function getGuestDeck(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const deck = JSON.parse(localStorage.getItem(GUEST_SRS_KEY) || '[]');
    return Array.isArray(deck) ? deck.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveGuestCard(refId: string) {
  if (typeof window === 'undefined') return false;
  try {
    const deck = getGuestDeck();
    if (!deck.includes(refId)) {
      deck.push(refId);
      localStorage.setItem(GUEST_SRS_KEY, JSON.stringify(deck));
    }
    return true;
  } catch {
    return false;
  }
}

let generation = 0;
const normalizeId = (id: string) => id.replace(/^curriculum:/, '');
function deckIndex(refs: string[]) {
  const ids = new Set<string>();
  for (const id of refs) {
    if (!id) continue;
    ids.add(normalizeId(id));
    ids.add(normalizeId(id).toLowerCase());
  }
  return ids;
}

export interface SRSState {
  cardRefIds: Set<string>;
  initialized: boolean;
  loading: boolean;

  initSRSDeck: () => Promise<void>;
  isCardInSRS: (cardRefId: string) => boolean;
  addCardToSRS: (cardType: 'vocabulary' | 'kanji' | 'kana', cardRefId: string, label?: string) => Promise<boolean>;
  reset: () => void;
}

export const useSRSStore = create<SRSState>((set, get) => ({
  cardRefIds: new Set<string>(),
  initialized: false,
  loading: false,

  initSRSDeck: async () => {
    const run = ++generation;
    const owner = useAuthStore.getState?.()?.user?.id;
    set({ loading: true });
    try {
      const res = await getAllCards();
      if (run !== generation) return;
      const ids = deckIndex(res.cards.map(card => card.cardRefId));
      // Retain a card saved while the initial deck request was in flight.
      for (const id of get().cardRefIds) ids.add(id);
      set({ cardRefIds: ids, initialized: true, loading: false });
    } catch {
      if (run !== generation) return;
      if (owner) set({ loading: false, initialized: false });
      else set({ cardRefIds: deckIndex(getGuestDeck()), loading: false, initialized: true });
    }
  },

  isCardInSRS: (cardRefId: string) => {
    if (!cardRefId) return false;
    const ids = get().cardRefIds;
    return ids.has(normalizeId(cardRefId)) || ids.has(normalizeId(cardRefId).toLowerCase());
  },

  addCardToSRS: async (cardType: 'vocabulary' | 'kanji' | 'kana', cardRefId: string, label?: string) => {
    if (!cardRefId) return false;
    cardRefId = normalizeId(cardRefId);

    // Check if already in deck
    if (get().isCardInSRS(cardRefId)) {
      toast('Card already in SRS deck', { icon: 'ℹ️' });
      return true;
    }

    const user = typeof useAuthStore?.getState === 'function' ? useAuthStore.getState()?.user : null;

    if (!user) {
      if (!saveGuestCard(cardRefId)) {
        toast.error('Could not save this card on your device.');
        return false;
      }
      const nextIds = new Set(get().cardRefIds);
      nextIds.add(cardRefId);
      nextIds.add(cardRefId.toLowerCase());
      set({ cardRefIds: nextIds });
      const display = label || cardRefId;
      toast.success(`Added "${display}" to local review deck! (Sign in to sync across devices)`, { icon: '🗂️' });
      return true;
    }

    // Attempt backend persistence for logged in users
    try {
      await addCard({ cardType, cardRefId });

      if (useAuthStore.getState?.()?.user?.id !== user.id) return false;
      // Only confirm membership after the API accepts the card.
      const nextIds = new Set(get().cardRefIds);
      nextIds.add(cardRefId);
      nextIds.add(cardRefId.toLowerCase());
      set({ cardRefIds: nextIds });

      void getDueCardCount().then(({ count }) => {
        if (useAuthStore.getState?.()?.user?.id === user.id) {
          useProgressStore.setState({ srsReviewsDue: count });
        }
      }).catch(() => { /* A badge refresh failure does not undo a successful save. */ });

      const display = label || cardRefId;
      toast.success(`Added "${display}" to SRS review deck! 🗂️`);
      return true;
    } catch (err: any) {
      console.error('Failed to add card to SRS:', err);
      toast.error(err?.message || 'Failed to add card to SRS');
      return false;
    }
  },

  reset: () => {
    generation++;
    set({ cardRefIds: new Set<string>(), initialized: false, loading: false });
  },
}));


// Never let a previous account's late response repopulate the active deck.
useAuthStore.subscribe?.((next, prev) => {
  if (next.user?.id !== prev.user?.id) useSRSStore.getState().reset();
});
