// Shared app state (Zustand, persisted). Owner: chat 1. Others may ADD fields/actions, not restructure.
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import type { HeatSpike } from '../data/demo';
import type { Destination, Lang, Role, RouteDecision, ScanEvent } from '../types';

export interface Approval {
  destinationId: string | null;
  decision: RouteDecision;
  approvedAt: string;
  role: Role;
}

export interface DonationResponse {
  batchId: string;
  partnerId: string;
  response: 'accepted' | 'declined';
  t: string;
}

interface ShelfieState {
  role: Role;
  language: Lang;
  approvals: Record<string, Approval>;
  scanEvents: ScanEvent[];
  destinationOverrides: Record<string, Partial<Destination>>;
  watchlist: string[];
  donationResponses: DonationResponse[];
  /** Demo mode (chat 6): simulated heat spikes appended to live batches. */
  heatSpikes: Record<string, HeatSpike>;
  setRole: (role: Role) => void;
  setLanguage: (lang: Lang) => void;
  approve: (batchId: string, approval: Approval) => void;
  clearApproval: (batchId: string) => void;
  addScanEvent: (e: ScanEvent) => void;
  setDestinationOverride: (destId: string, patch: Partial<Destination>) => void;
  toggleWatch: (batchId: string) => void;
  addDonationResponse: (r: DonationResponse) => void;
  addHeatSpike: (batchId: string, spike: HeatSpike) => void;
  /** Clears every demo change (approvals, scans, edits, spikes...) but keeps role and language. */
  resetDemo: () => void;
}

/** localStorage wrapped in try/catch (private mode, quota, SSR). */
const safeStorage: StateStorage = {
  getItem: (k) => {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  setItem: (k, v) => {
    try { localStorage.setItem(k, v); } catch { /* ignore */ }
  },
  removeItem: (k) => {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
  },
};

const initial = {
  role: 'importer' as Role,
  language: 'en' as Lang,
  approvals: {},
  scanEvents: [],
  destinationOverrides: {},
  watchlist: [],
  donationResponses: [],
  heatSpikes: {} as Record<string, HeatSpike>,
};

export const useStore = create<ShelfieState>()(
  persist(
    (set) => ({
      ...initial,
      setRole: (role) => set({ role }),
      setLanguage: (language) => set({ language }),
      approve: (batchId, approval) => set((s) => ({ approvals: { ...s.approvals, [batchId]: approval } })),
      clearApproval: (batchId) =>
        set((s) => {
          const { [batchId]: _removed, ...rest } = s.approvals;
          void _removed;
          return { approvals: rest };
        }),
      addScanEvent: (e) => set((s) => ({ scanEvents: [...s.scanEvents, e] })),
      setDestinationOverride: (destId, patch) =>
        set((s) => ({
          destinationOverrides: { ...s.destinationOverrides, [destId]: { ...s.destinationOverrides[destId], ...patch } },
        })),
      toggleWatch: (batchId) =>
        set((s) => ({
          watchlist: s.watchlist.includes(batchId) ? s.watchlist.filter((b) => b !== batchId) : [...s.watchlist, batchId],
        })),
      addDonationResponse: (r) => set((s) => ({ donationResponses: [...s.donationResponses, r] })),
      addHeatSpike: (batchId, spike) => set((s) => ({ heatSpikes: { ...s.heatSpikes, [batchId]: spike } })),
      resetDemo: () => set((s) => ({ ...initial, role: s.role, language: s.language })),
    }),
    { name: 'shelfie-state-v1', storage: createJSONStorage(() => safeStorage), version: 1 },
  ),
);
