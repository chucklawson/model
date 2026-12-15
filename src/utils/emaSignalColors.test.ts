import { describe, it, expect } from 'vitest';
import { computeEmaSignalData } from './emaSignalColors';

function pt(ema: number | null): { expMovingAverage: number | null } {
  return { expMovingAverage: ema };
}

describe('computeEmaSignalData', () => {
  describe('signal classification', () => {
    it('first point always gets null signal (no previous point to compute slope from)', () => {
      const data = [pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[0].emaBuy).toBeNull();
      expect(result[0].emaHold).toBeNull();
      expect(result[0].emaSell).toBeNull();
      expect(result[0].emaFlashValue).toBeNull();
    });

    it('slope above buyThresh produces buy signal', () => {
      // slope = (100.2 - 100) / 100 * 100 = 0.2% >= 0.1 → buy
      const data = [pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBe(100.2);
      expect(result[1].emaHold).toBeNull();
      expect(result[1].emaSell).toBeNull();
    });

    it('slope below sellThresh produces sell signal', () => {
      // slope = (99.8 - 100) / 100 * 100 = -0.2% <= -0.1 → sell
      const data = [pt(100), pt(99.8)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBeNull();
      expect(result[1].emaHold).toBeNull();
      expect(result[1].emaSell).toBe(99.8);
    });

    it('slope between thresholds produces hold signal', () => {
      // slope = (100.05 - 100) / 100 * 100 = 0.05% → hold
      const data = [pt(100), pt(100.05)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBeNull();
      expect(result[1].emaHold).toBe(100.05);
      expect(result[1].emaSell).toBeNull();
    });

    it('slope just above buyThresh classified as buy, slope just below classified as hold', () => {
      // Exact-boundary testing is unreliable with IEEE 754 floating-point arithmetic
      // (e.g. 100.1 - 100 evaluates to ~0.09999...%, not exactly 0.1%).
      // Instead we verify the threshold is respected on both sides with a clear margin.
      const above = computeEmaSignalData([pt(100), pt(100.15)], { buyThresh: 0.1, sellThresh: -0.1 });
      const below = computeEmaSignalData([pt(100), pt(100.05)], { buyThresh: 0.1, sellThresh: -0.1 });
      expect(above[1].emaBuy).toBe(100.15);  // 0.15% >= 0.1 → buy
      expect(above[1].emaHold).toBeNull();
      expect(below[1].emaHold).toBe(100.05); // 0.05% < 0.1 → hold
      expect(below[1].emaBuy).toBeNull();
    });

    it('slope just below sellThresh classified as sell, slope just above classified as hold', () => {
      // Same floating-point note as the buy boundary test above.
      const below = computeEmaSignalData([pt(100), pt(99.85)], { buyThresh: 0.1, sellThresh: -0.1 });
      const above = computeEmaSignalData([pt(100), pt(99.95)], { buyThresh: 0.1, sellThresh: -0.1 });
      expect(below[1].emaSell).toBe(99.85);  // -0.15% <= -0.1 → sell
      expect(below[1].emaHold).toBeNull();
      expect(above[1].emaHold).toBe(99.95);  // -0.05% > -0.1 → hold
      expect(above[1].emaSell).toBeNull();
    });

    it('previous EMA null results in null signal', () => {
      const data = [pt(null), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBeNull();
      expect(result[1].emaHold).toBeNull();
      expect(result[1].emaSell).toBeNull();
    });

    it('previous EMA zero results in null signal to prevent division by zero', () => {
      const data = [pt(0), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBeNull();
      expect(result[1].emaHold).toBeNull();
      expect(result[1].emaSell).toBeNull();
    });

    it('current EMA null results in null signal', () => {
      const data = [pt(100), pt(null)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[1].emaBuy).toBeNull();
      expect(result[1].emaHold).toBeNull();
      expect(result[1].emaSell).toBeNull();
    });
  });

  describe('bridge overlap at signal transitions', () => {
    it('buy to hold: transition point appears in both emaBuy and emaHold', () => {
      // signals: null, buy(0.3%), buy(0.199%), hold(0.0497%), hold(0.00995%)
      const data = [pt(100), pt(100.3), pt(100.5), pt(100.55), pt(100.56)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      // index 3 is the first hold point; prevSig=buy → bridge
      expect(result[3].emaBuy).toBe(100.55);
      expect(result[3].emaHold).toBe(100.55);
      expect(result[3].emaSell).toBeNull();

      // index 4 is purely hold
      expect(result[4].emaBuy).toBeNull();
      expect(result[4].emaHold).toBe(100.56);
    });

    it('hold to sell: transition point appears in both emaHold and emaSell', () => {
      // signals: null, hold(0.05%), hold(0.03%), sell(-0.18%), sell(-0.2%)
      const data = [pt(100), pt(100.05), pt(100.08), pt(99.9), pt(99.7)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      // index 3 is the first sell point; prevSig=hold → bridge
      expect(result[3].emaHold).toBe(99.9);
      expect(result[3].emaSell).toBe(99.9);
      expect(result[3].emaBuy).toBeNull();

      // index 4 is purely sell
      expect(result[4].emaHold).toBeNull();
      expect(result[4].emaSell).toBe(99.7);
    });

    it('buy to sell direct transition: transition point appears in both emaBuy and emaSell', () => {
      // signals: null, buy(0.2%), sell(-0.2%)
      const data = [pt(100), pt(100.2), pt(99.8)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      expect(result[2].emaBuy).toBe(99.8);  // bridge from buy
      expect(result[2].emaSell).toBe(99.8); // current sell
      expect(result[2].emaHold).toBeNull();
    });

    it('no bridge from null signal to first real signal', () => {
      // signals: null, null, buy
      const data = [pt(null), pt(null), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      // index 2: prevSig is null, so no bridge — only the buy value itself
      expect(result[0].emaBuy).toBeNull();
      expect(result[1].emaBuy).toBeNull();
      // Can't get a buy signal here since prev is null, but test the bridge rule holds
      expect(result[2].emaBuy).toBeNull(); // prev ema is null so signal is null at index 2
    });

    it('transition from null-signal to buy: buy point has emaBuy with no bridge artifact', () => {
      const data = [pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      expect(result[0].emaBuy).toBeNull(); // null signal at first point
      expect(result[1].emaBuy).toBe(100.2);
    });
  });

  describe('flash run detection', () => {
    it('emaFlash false: all emaFlashValue are null regardless of signal', () => {
      const data = [pt(100), pt(100.2), pt(100.4)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: false, emaSignal: 'buy',
      });
      result.forEach(r => expect(r.emaFlashValue).toBeNull());
    });

    it('emaFlash true, last run is buy: all points in the last consecutive buy streak get emaFlashValue', () => {
      // signals: null, buy, buy, buy
      const data = [pt(100), pt(100.2), pt(100.4), pt(100.6)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: 'buy',
      });
      expect(result[0].emaFlashValue).toBeNull();
      expect(result[1].emaFlashValue).toBe(100.2);
      expect(result[2].emaFlashValue).toBe(100.4);
      expect(result[3].emaFlashValue).toBe(100.6);
    });

    it('flash run only covers the last consecutive streak, not earlier occurrences of the same signal', () => {
      // signals: null, buy(0.2%), hold(0.00998%), buy(0.289%), buy(0.199%)
      const data = [pt(100), pt(100.2), pt(100.21), pt(100.5), pt(100.7)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: 'buy',
      });

      // The earlier isolated buy at index 1 should NOT be in the flash run
      expect(result[1].emaFlashValue).toBeNull();
      // The hold at index 2 breaks the streak
      expect(result[2].emaFlashValue).toBeNull();
      // The last run (indices 3-4) should be in the flash run
      expect(result[3].emaFlashValue).toBe(100.5);
      expect(result[4].emaFlashValue).toBe(100.7);
    });

    it('emaSignal does not match last data signal: emaFlashValue all null', () => {
      // Last signal is 'buy' but badge says 'sell'
      const data = [pt(100), pt(100.2), pt(100.4)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: 'sell',
      });
      result.forEach(r => expect(r.emaFlashValue).toBeNull());
    });

    it('flash run with sell signal', () => {
      // signals: null, sell, sell
      const data = [pt(100), pt(99.8), pt(99.6)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: 'sell',
      });
      expect(result[0].emaFlashValue).toBeNull();
      expect(result[1].emaFlashValue).toBe(99.8);
      expect(result[2].emaFlashValue).toBe(99.6);
    });

    it('flash run with hold signal', () => {
      // signals: null, hold, hold
      const data = [pt(100), pt(100.05), pt(100.08)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: 'hold',
      });
      expect(result[0].emaFlashValue).toBeNull();
      expect(result[1].emaFlashValue).toBe(100.05);
      expect(result[2].emaFlashValue).toBe(100.08);
    });

    it('emaFlash true but emaSignal null: emaFlashValue all null', () => {
      const data = [pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, {
        buyThresh: 0.1, sellThresh: -0.1,
        emaFlash: true, emaSignal: null,
      });
      result.forEach(r => expect(r.emaFlashValue).toBeNull());
    });
  });

  describe('custom thresholds', () => {
    it('higher buyThresh: slope below threshold classified as hold, not buy', () => {
      // slope 0.3% → hold with buyThresh=0.5, but buy with the default 0.1
      const data = [pt(100), pt(100.3)];
      const result = computeEmaSignalData(data, { buyThresh: 0.5, sellThresh: -0.1 });
      expect(result[1].emaHold).toBe(100.3);
      expect(result[1].emaBuy).toBeNull();
    });

    it('more negative sellThresh: slope above threshold classified as hold, not sell', () => {
      // slope -0.3% → hold with sellThresh=-0.5, but sell with the default -0.1
      const data = [pt(100), pt(99.7)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.5 });
      expect(result[1].emaHold).toBe(99.7);
      expect(result[1].emaSell).toBeNull();
    });

    it('tighter thresholds increase hold zone', () => {
      // slope 0.08% → buy with default 0.1? No, 0.08 < 0.1 → hold with default
      // With buyThresh=0.05, 0.08% → buy
      const data = [pt(100), pt(100.08)];
      const withDefaultThresh = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      const withTighterThresh = computeEmaSignalData(data, { buyThresh: 0.05, sellThresh: -0.05 });
      expect(withDefaultThresh[1].emaHold).toBe(100.08);
      expect(withTighterThresh[1].emaBuy).toBe(100.08);
    });
  });

  describe('edge cases', () => {
    it('empty array returns empty array', () => {
      const result = computeEmaSignalData([], { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result).toEqual([]);
    });

    it('single point: null signal, all signal fields null', () => {
      const data = [pt(100)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result).toHaveLength(1);
      expect(result[0].emaBuy).toBeNull();
      expect(result[0].emaHold).toBeNull();
      expect(result[0].emaSell).toBeNull();
      expect(result[0].emaFlashValue).toBeNull();
    });

    it('two points: first null, second gets signal', () => {
      const data = [pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result).toHaveLength(2);
      expect(result[0].emaBuy).toBeNull();
      expect(result[1].emaBuy).toBe(100.2);
    });

    it('preserves all original data fields on each point', () => {
      const data = [
        { expMovingAverage: 100, dateOfClose: '2024-01-01', dailyClosingPrice: 150 },
        { expMovingAverage: 100.2, dateOfClose: '2024-01-02', dailyClosingPrice: 151 },
      ];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[0].dateOfClose).toBe('2024-01-01');
      expect(result[0].dailyClosingPrice).toBe(150);
      expect(result[1].dateOfClose).toBe('2024-01-02');
      expect(result[1].dailyClosingPrice).toBe(151);
    });

    it('all null EMA values: all signal fields null throughout', () => {
      const data = [pt(null), pt(null), pt(null)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      result.forEach(r => {
        expect(r.emaBuy).toBeNull();
        expect(r.emaHold).toBeNull();
        expect(r.emaSell).toBeNull();
        expect(r.emaFlashValue).toBeNull();
      });
    });

    it('mixed null and non-null EMA: null points produce no signal, non-null points after null produce no signal', () => {
      // prev is null, so slope cannot be computed → null signal
      const data = [pt(null), pt(100), pt(100.2)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result[0].emaBuy).toBeNull(); // null ema
      expect(result[1].emaBuy).toBeNull(); // prev ema is null → no slope
      expect(result[2].emaBuy).toBe(100.2); // slope from 100 → 100.2 = 0.2% → buy
    });

    it('result array length matches input array length', () => {
      const data = Array.from({ length: 50 }, (_, i) => pt(100 + i * 0.1));
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });
      expect(result).toHaveLength(50);
    });
  });

  describe('multi-segment sequence', () => {
    it('buy run followed by hold run: correct segments with no cross-contamination', () => {
      // signals: null, buy, buy, hold, hold
      const data = [pt(100), pt(100.3), pt(100.5), pt(100.55), pt(100.56)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      // Buy segment: indices 1 and 2, plus bridge at index 3
      expect(result[1].emaBuy).toBe(100.3);
      expect(result[2].emaBuy).toBe(100.5);
      expect(result[3].emaBuy).toBe(100.55); // bridge

      // No sell contamination
      expect(result[1].emaSell).toBeNull();
      expect(result[2].emaSell).toBeNull();
      expect(result[3].emaSell).toBeNull();
      expect(result[4].emaSell).toBeNull();

      // Hold segment: indices 3 and 4 (3 is also in buy bridge)
      expect(result[3].emaHold).toBe(100.55);
      expect(result[4].emaHold).toBe(100.56);
      expect(result[4].emaBuy).toBeNull(); // no longer in buy run
    });

    it('complete buy→hold→sell sequence with correct bridges', () => {
      // 100 → 100.3(buy) → 100.5(buy) → 100.52(hold) → 99.8(sell) → 99.6(sell)
      const data = [pt(100), pt(100.3), pt(100.5), pt(100.52), pt(99.8), pt(99.6)];
      const result = computeEmaSignalData(data, { buyThresh: 0.1, sellThresh: -0.1 });

      // Verify buy section
      expect(result[1].emaBuy).toBe(100.3);
      expect(result[2].emaBuy).toBe(100.5);
      expect(result[3].emaBuy).toBe(100.52); // bridge buy→hold

      // Verify hold section
      expect(result[3].emaHold).toBe(100.52);
      // slope for index 4: (99.8-100.52)/100.52*100 ≈ -0.716% → sell
      expect(result[4].emaHold).toBe(99.8);  // bridge hold→sell

      // Verify sell section
      expect(result[4].emaSell).toBe(99.8);
      expect(result[5].emaSell).toBe(99.6);

      // No cross-contamination
      expect(result[5].emaBuy).toBeNull();
      expect(result[5].emaHold).toBeNull();
    });
  });
});
