import type { SimResult } from './SimulatorTypes';

export type EmaRegenPeriod = 'Daily' | 'Weekly' | 'BiWeekly' | 'Monthly' | 'Quarterly';

export interface DeepRegressionParams {
  ticker: string;
  startDate: string;
  endDate: string;
  riskPerTrade: number;
  slippage: number;
  commission: number;
  buySlope: number;
  sellSlope: number;
  atrPeriod: number;
  stopAtrMult: number;
  timeStopBars: number;
  initialShares: number;
  initialPrice: number;
  periodLow: number;
  periodHigh: number;
  periodStep: number;
  emaRegenPeriod: EmaRegenPeriod;
}

export const DEEP_REGRESSION_DEFAULT_PARAMS: Omit<DeepRegressionParams, 'ticker' | 'startDate' | 'endDate'> = {
  riskPerTrade: 600,
  slippage: 0.01,
  commission: 1,
  buySlope: 0.1,
  sellSlope: -0.1,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 90,
  initialShares: 0,
  initialPrice: 0,
  periodLow: 10,
  periodHigh: 100,
  periodStep: 2,
  emaRegenPeriod: 'Weekly',
};

export interface DeepRegressionDayResult {
  date: string;
  period: number;
  ema: number | null;
  emaSlope: number | null;
  runPnl: number | null;
  runPct: number | null;
  tradeCount: number | null;
  longGainAmt: number | null;
  longGainPct: number | null;
}

export interface DeepRegressionResult extends SimResult {
  dailyOptimal: DeepRegressionDayResult[];
  modalPeriod: number;
  modalPeriodCount: number;
}
