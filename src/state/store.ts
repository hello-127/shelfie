// Shared app state (Zustand, persisted).
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { setShippedBatches } from '../data';
import type { HeatSpike } from '../data/demo';
import type { SupplyOrder } from '../data/suppliers';
import type { Batch, Destination, Lang, Role, RouteDecision, ScanEvent } from '../types';

/** One shop in an approved plan: the distributor sends a request, the shop accepts or declines it. */
export interface ApprovalPart {
  destinationId: string;
  decision: RouteDecision;
  kg: number;
  /** cancelled = the distributor withdrew a request the shop had not answered yet. */
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  sentAt: string;
  respondedAt?: string;
}

export interface Approval {
  destinationId: string | null;
  decision: RouteDecision;
  approvedAt: string;
  role: Role;
  /** Split plan sent to shops. Missing on old approvals = whole batch, already accepted. */
  parts?: ApprovalPart[];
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
  /** Demo mode: simulated heat spikes appended to live batches. */
  heatSpikes: Record<string, HeatSpike>;
  /** Orders the distributor sent to suppliers. */
  supplyOrders: SupplyOrder[];
  /** Batches suppliers created (with their passport) when shipping an order. */
  shippedBatches: Batch[];
  setRole: (role: Role) => void;
  setLanguage: (lang: Lang) => void;
  approve: (batchId: string, approval: Approval) => void;
  clearApproval: (batchId: string) => void;
  /** Add more shop requests to an existing approval (re-plan after a decline). */
  addParts: (batchId: string, parts: ApprovalPart[]) => void;
  /** A shop or rescue partner answers a request. */
  respondToPart: (batchId: string, destinationId: string, status: 'accepted' | 'declined') => void;
  /** The distributor withdraws a request that is still waiting (accepted ones are a deal and stay). */
  cancelPart: (batchId: string, destinationId: string) => void;
  addScanEvent: (e: ScanEvent) => void;
  setDestinationOverride: (destId: string, patch: Partial<Destination>) => void;
  toggleWatch: (batchId: string) => void;
  addDonationResponse: (r: DonationResponse) => void;
  addHeatSpike: (batchId: string, spike: HeatSpike) => void;
  /** Distributor orders from a supplier. */
  placeOrder: (order: SupplyOrder) => void;
  /** Supplier accepts or declines a waiting order. */
  respondToOrder: (orderId: string, status: 'accepted' | 'declined') => void;
  /** Supplier ships an accepted order: the new batch is added for everyone. */
  shipOrder: (orderId: string, batch: Batch) => void;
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
  supplyOrders: [] as SupplyOrder[],
  shippedBatches: [] as Batch[],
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
      addParts: (batchId, parts) =>
        set((s) => {
          const a = s.approvals[batchId];
          if (!a) return {};
          return { approvals: { ...s.approvals, [batchId]: { ...a, parts: [...(a.parts ?? []), ...parts] } } };
        }),
      respondToPart: (batchId, destinationId, status) =>
        set((s) => {
          const a = s.approvals[batchId];
          if (!a?.parts) return {};
          const respondedAt = new Date().toISOString();
          const parts = a.parts.map((p) => (p.destinationId === destinationId && p.status === 'pending' ? { ...p, status, respondedAt } : p));
          return { approvals: { ...s.approvals, [batchId]: { ...a, parts } } };
        }),
      cancelPart: (batchId, destinationId) =>
        set((s) => {
          const a = s.approvals[batchId];
          if (!a?.parts) return {};
          const respondedAt = new Date().toISOString();
          const parts = a.parts.map((p) => (p.destinationId === destinationId && p.status === 'pending' ? { ...p, status: 'cancelled' as const, respondedAt } : p));
          return { approvals: { ...s.approvals, [batchId]: { ...a, parts } } };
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
      placeOrder: (order) => set((s) => ({ supplyOrders: [...s.supplyOrders, order] })),
      respondToOrder: (orderId, status) =>
        set((s) => ({
          supplyOrders: s.supplyOrders.map((o) => (o.id === orderId && o.status === 'pending' ? { ...o, status, respondedAt: new Date().toISOString() } : o)),
        })),
      shipOrder: (orderId, batch) =>
        set((s) => {
          const o = s.supplyOrders.find((x) => x.id === orderId);
          if (!o || o.status !== 'accepted' || s.shippedBatches.some((b) => b.id === batch.id)) return {};
          return {
            supplyOrders: s.supplyOrders.map((x) => (x.id === orderId ? { ...x, status: 'shipped' as const, batchId: batch.id, respondedAt: new Date().toISOString() } : x)),
            shippedBatches: [...s.shippedBatches, batch],
          };
        }),
      resetDemo: () => set((s) => ({ ...initial, role: s.role, language: s.language })),
    }),
    { name: 'shelfie-state-v1', storage: createJSONStorage(() => safeStorage), version: 1 },
  ),
);

// Keep data lookups (passport, scan, stickers) in step with the batches shipped in the demo.
setShippedBatches(useStore.getState().shippedBatches);
useStore.subscribe((s) => setShippedBatches(s.shippedBatches));
