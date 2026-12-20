/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo, useCallback } from 'react';
import type { ReactNode } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';
import type { PortfolioSnapshot, TickerLot, CashPosition, Portfolio } from '../types';

const client = generateClient<Schema>();

interface SnapshotContextValue {
  activeSnapshot: PortfolioSnapshot | null;
  setActiveSnapshot: (s: PortfolioSnapshot | null) => void;
  isSnapshotMode: boolean;
  snapshotLots: TickerLot[];
  snapshotCashPositions: CashPosition[];
  snapshotPortfolios: Portfolio[];
  updateSnapshotLots: (lots: TickerLot[]) => Promise<void>;
}

const SnapshotContext = createContext<SnapshotContextValue | null>(null);

export function SnapshotProvider({ children }: { children: ReactNode }) {
  const [activeSnapshot, setActiveSnapshot] = useState<PortfolioSnapshot | null>(null);

  const isSnapshotMode = activeSnapshot !== null;

  const snapshotLots = useMemo<TickerLot[]>(() => {
    if (!activeSnapshot) return [];
    try {
      return JSON.parse(activeSnapshot.lotsJson) as TickerLot[];
    } catch {
      return [];
    }
  }, [activeSnapshot]);

  const snapshotCashPositions = useMemo<CashPosition[]>(() => {
    if (!activeSnapshot) return [];
    try {
      return JSON.parse(activeSnapshot.cashPositionsJson) as CashPosition[];
    } catch {
      return [];
    }
  }, [activeSnapshot]);

  const snapshotPortfolios = useMemo<Portfolio[]>(() => {
    if (!activeSnapshot) return [];
    try {
      return JSON.parse(activeSnapshot.portfoliosJson) as Portfolio[];
    } catch {
      return [];
    }
  }, [activeSnapshot]);

  const updateSnapshotLots = useCallback(async (lots: TickerLot[]) => {
    if (!activeSnapshot) return;
    const lotsJson = JSON.stringify(lots);
    await client.models.PortfolioSnapshot.update({ id: activeSnapshot.id, lotsJson });
    setActiveSnapshot({ ...activeSnapshot, lotsJson });
  }, [activeSnapshot]);

  return (
    <SnapshotContext.Provider value={{
      activeSnapshot,
      setActiveSnapshot,
      isSnapshotMode,
      snapshotLots,
      snapshotCashPositions,
      snapshotPortfolios,
      updateSnapshotLots,
    }}>
      {children}
    </SnapshotContext.Provider>
  );
}

export function useSnapshot(): SnapshotContextValue {
  const ctx = useContext(SnapshotContext);
  if (!ctx) throw new Error('useSnapshot must be used within SnapshotProvider');
  return ctx;
}
