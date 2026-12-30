export interface EmaSimulatorParams {
  ticker: string;
  startDate: string;
  endDate: string;
  riskPerTrade: number;
  slippage: number;
  commission: number;
  emaPeriod: number;
  buySlope: number;
  sellSlope: number;
  atrPeriod: number;
  stopAtrMult: number;
  timeStopBars: number;
  initialShares: number;
  initialPrice: number;
  holdingsMode: boolean;
  shortPct?: number;
}

export const EMA_DEFAULT_PARAMS: Omit<EmaSimulatorParams, 'ticker' | 'startDate' | 'endDate'> = {
  riskPerTrade: 600,
  slippage: 0.01,
  commission: 1,
  emaPeriod: 10,
  buySlope: 0.1,
  sellSlope: -0.1,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 90,
  initialShares: 0,
  initialPrice: 0,
  holdingsMode: false,
  shortPct: 100,
};

export interface EmaLongTradeSimulatorParams {
  ticker: string;
  startDate: string;
  endDate: string;
  riskPerTrade: number;
  slippage: number;
  commission: number;
  emaPeriod: number;
  buySlope: number;
  sellSlope: number;
  atrPeriod: number;
  stopAtrMult: number;
  timeStopBars: number;
  initialShares: number;
  initialPrice: number;
  holdingsMode: boolean;
  tradePct: number;
  fixedValue?: number;
}

export const EMA_LONG_TRADE_DEFAULT_PARAMS: Omit<EmaLongTradeSimulatorParams, 'ticker' | 'startDate' | 'endDate'> = {
  riskPerTrade: 600,
  slippage: 0.01,
  commission: 1,
  emaPeriod: 10,
  buySlope: 0.1,
  sellSlope: -0.1,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 365,
  initialShares: 0,
  initialPrice: 0,
  holdingsMode: false,
  tradePct: 50,
};
