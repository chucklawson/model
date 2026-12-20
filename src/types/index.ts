// ============================================
// FILE: src/types/index.ts
// ============================================
export interface Portfolio {
  id: string;
  name: string;
  color?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
  owner?: string;
}

export interface Ticker {
  id: string;
  symbol: string;
  companyName?: string;
  baseYield: number;
  expectedFiveYearGrowth?: number;
  createdAt?: string;
  updatedAt?: string;
  owner?: string;
}

export interface TickerLot {
  id?: string;
  ticker: string;
  companyName?: string;
  shares: number;
  costPerShare: number;
  purchaseDate: string;
  portfolios: string[];
  calculateAccumulatedProfitLoss?: boolean;
  isDividend?: boolean;
  isShort?: boolean;
  baseYield?: number;
  expectedFiveYearGrowth?: string | number;
  notes?: string;
  totalCost: number;
  createdAt?: string;
  updatedAt?: string;
  owner?: string;
}

export interface TickerSummary {
  ticker: string;
  companyName?: string;
  baseYield: number;
  expectedFiveYearGrowth: number;
  totalShares: number;
  totalCost: number;
  averageCostPerShare: number;
  lotCount: number;
  earliestPurchase: string;
  latestPurchase: string;
  portfolios: string[];
  positionType: 'long' | 'short';
  todayShares: number;
  todayAvgCost: number;
}

export interface LotFormData {
  ticker: string;
  shares: number;
  costPerShare: number;
  purchaseDate: string;
  portfolios: string[];
  calculateAccumulatedProfitLoss: boolean;
  isDividend: boolean;
  isShort: boolean;
  notes: string;
}

// CSV Import Types
export interface ParsedCSVRow {
  ticker: string;
  companyName?: string;
  baseYield?: number;
  expectedFiveYearGrowth?: number;
  shares: number;
  costPerShare: number;
  purchaseDate: string;
  portfolios: string[];
  calculatePL?: boolean;
  calculateAccumulatedProfitLoss?: boolean;
  isDividend?: boolean;
  notes?: string;
  rowIndex: number;
  originalRow: string;
}

export interface ParsedCSVData {
  rows: ParsedCSVRow[];
  headers: string[];
  totalRows: number;
}

export interface FieldError {
  field: string;
  message: string;
}

export type ValidationStatus = 'valid' | 'duplicate' | 'invalid';

export interface ValidationResult {
  row: ParsedCSVRow;
  status: ValidationStatus;
  errors: FieldError[];
  isDuplicate?: boolean;
  duplicateReason?: string;
}

export interface ImportProgress {
  current: number;
  total: number;
  percentage: number;
  currentOperation: string;
}

export interface ImportResult {
  totalRows: number;
  imported: number;
  skipped: number;
  failed: number;
  tickersCreated: number;
  tickersSkipped: number;
  portfoliosCreated: string[];
  details: {
    row: ParsedCSVRow;
    status: 'success' | 'skipped' | 'failed';
    reason?: string;
  }[];
}

export interface CashPosition {
  id?: string;
  type: 'TREASURY' | 'MONEY_MARKET';
  label: string;
  principal: number;
  annualYieldPct: number;
  endDate?: string;
  portfolios: string[];
  createdAt?: string;
  updatedAt?: string;
  owner?: string;
}

export interface PortfolioSnapshot {
  id: string;
  name: string;
  description?: string;
  capturedAt: string;
  lotsJson: string;
  cashPositionsJson: string;
  portfoliosJson: string;
  createdAt?: string;
  updatedAt?: string;
  owner?: string;
}

// YTD Performance Types
export type { YTDTickerPerformance, YTDPortfolioPerformance, HistoricalPrice } from './ytd';
