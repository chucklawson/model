export interface SimulatorParams {
  ticker: string;
  startDate: string;
  endDate: string;
  riskPerTrade: number;
  slippage: number;
  commission: number;
  borrowRateAnnual: number;
  bbPeriod: number;
  bbStdDev: number;
  rsiPeriod: number;
  rsiOverbought: number;
  rsiOversold: number;
  stochFastPeriod: number;
  stochSlowPeriod: number;
  stochOverbought: number;
  stochOversold: number;
  useBb: boolean;
  useRsi: boolean;
  useStoch: boolean;
  useAdxVeto: boolean;
  triggerWindow: number;
  adxPeriod: number;
  adxThreshold: number;
  atrPeriod: number;
  stopAtrMult: number;
  timeStopBars: number;
  initialShares: number;
  initialPrice: number;
  useMaTrend: boolean;
  maPeriod: number;
  maSlopeLookback: number;
  maSlopeThreshold: number;
  useEma: boolean;
  emaPeriod: number;
  emaSlopeThreshold: number;
  emaSlopeExitThreshold: number;
}

export const DEFAULT_PARAMS: Omit<SimulatorParams, 'ticker' | 'startDate' | 'endDate'> = {
  riskPerTrade: 600,
  slippage: 0.01,
  commission: 1,
  borrowRateAnnual: 0.03,
  bbPeriod: 20,
  bbStdDev: 2,
  rsiPeriod: 14,
  rsiOverbought: 70,
  rsiOversold: 30,
  stochFastPeriod: 14,
  stochSlowPeriod: 3,
  stochOverbought: 80,
  stochOversold: 20,
  useBb: true,
  useRsi: true,
  useStoch: true,
  useAdxVeto: true,
  triggerWindow: 3,
  adxPeriod: 14,
  adxThreshold: 25,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 10,
  initialShares: 0,
  initialPrice: 0,
  useMaTrend: true,
  maPeriod: 200,
  maSlopeLookback: 20,
  maSlopeThreshold: 2.0,
  useEma: false,
  emaPeriod: 10,
  emaSlopeThreshold: 0,
  emaSlopeExitThreshold: 0,
};

export interface BarIndicators {
  upperBand: number;
  middleBand: number;
  lowerBand: number;
  rsi: number | null;
  stochK: number | null;
  adx: number | null;
  plusDI: number | null;
  minusDI: number | null;
  atr: number | null;
  ma: number | null;
  maSlope: number | null;
  ema?: number | null;
  emaSlope?: number | null;
}

export interface AdjBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type SimPhase =
  | { phase: 'idle' }
  | {
      phase: 'awaitingTrigger';
      setupDate: string;
      upperBand: number;
      midBand: number;
      atr: number;
      count: number;
    }
  | { phase: 'pendingEntry'; triggerDate: string; midBand: number; atr: number }
  | {
      phase: 'openPosition';
      entryDate: string;
      entryIndex: number;
      entryPrice: number;
      stopPrice: number;
      shares: number;
      midBand: number;
      barsHeld: number;
      pendingExit: 'target' | 'time_stop' | null;
    };

export type LogEvent =
  | 'SETUP'
  | 'TRIGGER'
  | 'VETO'
  | 'ENTRY'
  | 'STOP_GAP'
  | 'STOP'
  | 'TARGET'
  | 'TIME_STOP'
  | 'END_OF_TEST'
  | 'IDLE'
  | 'SKIP_SHARES'
  | 'SKIP_RR'
  | 'EMA_BUY'
  | 'EMA_SELL'
  | 'EMA_SHORT'
  | 'EMA_COVER'
  | 'EMA_FLIP_SHORT'
  | 'EMA_FLIP_LONG'
  | 'EMA_PARTIAL_SHORT'
  | 'EMA_COVER_PARTIAL'
  | 'EMA_SELL_PARTIAL'
  | 'EMA_REINVEST';

export interface LogEntry {
  barIndex: number;
  date: string;
  event: LogEvent;
  detail: string;
}

export interface TradeRecord {
  id: number;
  entryDate: string;
  entryIndex: number;
  exitDate: string;
  exitIndex: number;
  entryPrice: number;
  exitPrice: number;
  shares: number;
  exitReason: 'stop' | 'target' | 'time_stop' | 'end_of_test' | 'partial_sell';
  grossPnl: number;
  dividendCharged: number;
  borrowCharged: number;
  commissions: number;
  netPnl: number;
}

export type Recommendation = 'short' | 'hold' | 'close' | 'buy' | 'sell' | null;

export interface SimResult {
  bars: AdjBar[];
  indicators: Map<string, BarIndicators>;
  dividends: Map<string, number>;
  log: LogEntry[];
  trades: TradeRecord[];
  equityCurve: { date: string; equity: number }[];
  finalEquity: number;
  startingEquity: number;
  recommendation: Recommendation;
}
