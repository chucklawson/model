import { describe, it, expect } from 'vitest';
import { generateCombinations } from './SimulatorOptimizer';
import type { SimulatorParams } from './SimulatorTypes';

const BASE_PARAMS: SimulatorParams = {
  ticker: 'TEST',
  startDate: '2024-01-01',
  endDate: '2024-12-31',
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
  useBb: false,
  useRsi: false,
  useStoch: false,
  useAdxVeto: false,
  triggerWindow: 3,
  adxPeriod: 14,
  adxThreshold: 25,
  atrPeriod: 14,
  stopAtrMult: 2,
  timeStopBars: 10,
  initialShares: 0,
  initialPrice: 0,
  useMaTrend: false,
  maPeriod: 200,
  maSlopeLookback: 20,
  maSlopeThreshold: 2.0,
  useEma: false,
  emaPeriod: 10,
  emaSlopeThreshold: 0,
  emaSlopeExitThreshold: 0,
};

const SHORT_TOGGLES = ['useBb', 'useRsi', 'useStoch', 'useAdxVeto', 'useEma'] as const;
const LONG_TOGGLES  = ['useBb', 'useRsi', 'useStoch', 'useAdxVeto', 'useMaTrend', 'useEma'] as const;

describe('SimulatorOptimizer.generateCombinations', () => {

  it('short generates exactly 31 combinations (2^5 - 1)', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    expect(combos).toHaveLength(31);
  });

  it('long generates exactly 63 combinations (2^6 - 1)', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    expect(combos).toHaveLength(63);
  });

  it('no all-false (all-off) combination is generated', () => {
    const shortCombos = generateCombinations(BASE_PARAMS, false);
    const hasAllOff = shortCombos.some(p =>
      SHORT_TOGGLES.every(k => p[k] === false)
    );
    expect(hasAllOff).toBe(false);
  });

  it('every short combination has at least one toggle set to true', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    for (const p of combos) {
      const anyOn = SHORT_TOGGLES.some(k => p[k] === true);
      expect(anyOn).toBe(true);
    }
  });

  it('every long combination has at least one toggle set to true', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    for (const p of combos) {
      const anyOn = LONG_TOGGLES.some(k => p[k] === true);
      expect(anyOn).toBe(true);
    }
  });

  it('all five short toggle fields are present in every combination', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    for (const p of combos) {
      for (const k of SHORT_TOGGLES) {
        expect(typeof p[k]).toBe('boolean');
      }
    }
  });

  it('all six long toggle fields are present in every combination', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    for (const p of combos) {
      for (const k of LONG_TOGGLES) {
        expect(typeof p[k]).toBe('boolean');
      }
    }
  });

  it('non-toggle base params are preserved unchanged in every short combination', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    for (const p of combos) {
      expect(p.ticker).toBe(BASE_PARAMS.ticker);
      expect(p.riskPerTrade).toBe(BASE_PARAMS.riskPerTrade);
      expect(p.stopAtrMult).toBe(BASE_PARAMS.stopAtrMult);
      expect(p.emaPeriod).toBe(BASE_PARAMS.emaPeriod);
    }
  });

  it('non-toggle base params are preserved unchanged in every long combination', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    for (const p of combos) {
      expect(p.ticker).toBe(BASE_PARAMS.ticker);
      expect(p.riskPerTrade).toBe(BASE_PARAMS.riskPerTrade);
      expect(p.stopAtrMult).toBe(BASE_PARAMS.stopAtrMult);
      expect(p.emaPeriod).toBe(BASE_PARAMS.emaPeriod);
    }
  });

  it('no duplicate short combinations', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    const keys = combos.map(p => SHORT_TOGGLES.map(k => p[k] ? '1' : '0').join(''));
    const unique = new Set(keys);
    expect(unique.size).toBe(combos.length);
  });

  it('no duplicate long combinations', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    const keys = combos.map(p => LONG_TOGGLES.map(k => p[k] ? '1' : '0').join(''));
    const unique = new Set(keys);
    expect(unique.size).toBe(combos.length);
  });

  it('short combinations cover all 31 unique toggle patterns', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    const keys = new Set(combos.map(p => SHORT_TOGGLES.map(k => p[k] ? '1' : '0').join('')));
    // All patterns from 00001 to 11111 (decimal 1–31)
    for (let mask = 1; mask < 32; mask++) {
      const expected = SHORT_TOGGLES.map((_, i) => (mask & (1 << i)) ? '1' : '0').join('');
      expect(keys.has(expected)).toBe(true);
    }
  });

  it('long combinations cover all 63 unique toggle patterns', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    const keys = new Set(combos.map(p => LONG_TOGGLES.map(k => p[k] ? '1' : '0').join('')));
    for (let mask = 1; mask < 64; mask++) {
      const expected = LONG_TOGGLES.map((_, i) => (mask & (1 << i)) ? '1' : '0').join('');
      expect(keys.has(expected)).toBe(true);
    }
  });

  it('useMaTrend is not included in short combinations', () => {
    const combos = generateCombinations(BASE_PARAMS, false);
    for (const p of combos) {
      // useMaTrend should remain at whatever baseParams had (false) — not iterated
      expect(p.useMaTrend).toBe(BASE_PARAMS.useMaTrend);
    }
  });

  it('useMaTrend is included in long combinations', () => {
    const combos = generateCombinations(BASE_PARAMS, true);
    const hasTrue  = combos.some(p => p.useMaTrend === true);
    const hasFalse = combos.some(p => p.useMaTrend === false);
    expect(hasTrue).toBe(true);
    expect(hasFalse).toBe(true);
  });

});
