import ATRAndADXChartData from "./ATRAndADXChartData.ts";
import type HistoricalPriceFull_V3 from "../HistoricalPriceFull_V3";

export default class ATRAndADXChartEntries {
  standardValues: HistoricalPriceFull_V3[];
  fullYearOfDataValues: HistoricalPriceFull_V3[];
  period: number;

  constructor(
    standardValuesIn: HistoricalPriceFull_V3[],
    fullYearOfDataValuesIn: HistoricalPriceFull_V3[],
    periodIn: number = 14
  ) {
    this.standardValues = standardValuesIn;
    this.fullYearOfDataValues = fullYearOfDataValuesIn;
    this.period = periodIn;
  }

  generateATRAndADXValues(): ATRAndADXChartData[] | null {
    if (this.standardValues.length === undefined || this.standardValues.length === 0) {
      return null;
    }

    const data = this.fullYearOfDataValues;
    const n = data.length;
    const p = this.period;

    if (n <= p) {
      console.log('Insufficient data for ATR/ADX calculation. Need more than ' + p + ' bars, have: ' + n);
      return null;
    }

    // Compute raw TR, +DM, -DM for bars 1..n-1 (bar 0 is the reference bar)
    const rawTR: number[] = new Array(n).fill(0);
    const rawPlusDM: number[] = new Array(n).fill(0);
    const rawMinusDM: number[] = new Array(n).fill(0);

    for (let i = 1; i < n; i++) {
      const H = data[i].high;
      const L = data[i].low;
      const prevC = data[i - 1].close;
      const prevH = data[i - 1].high;
      const prevL = data[i - 1].low;

      rawTR[i] = Math.max(H - L, Math.abs(H - prevC), Math.abs(L - prevC));

      const upMove = H - prevH;
      const downMove = prevL - L;
      rawPlusDM[i] = (upMove > downMove && upMove > 0) ? upMove : 0;
      rawMinusDM[i] = (downMove > upMove && downMove > 0) ? downMove : 0;
    }

    // Build output: warm-up entries (indices 0..p-1) are all null
    const tempData: ATRAndADXChartData[] = [];
    for (let i = 0; i < p; i++) {
      tempData.push(new ATRAndADXChartData(data[i].date, null, null, null, null, data[i].close));
    }

    // Wilder seed at bar p: simple average of rawTR/+DM/-DM over bars 1..p
    let smoothATR = 0;
    let smoothPlusDM = 0;
    let smoothMinusDM = 0;
    for (let i = 1; i <= p; i++) {
      smoothATR += rawTR[i];
      smoothPlusDM += rawPlusDM[i];
      smoothMinusDM += rawMinusDM[i];
    }
    smoothATR /= p;
    smoothPlusDM /= p;
    smoothMinusDM /= p;

    // Bar p: first ATR/+DI/-DI values, ADX still null
    const plusDI_p = smoothATR > 0 ? 100 * smoothPlusDM / smoothATR : 0;
    const minusDI_p = smoothATR > 0 ? 100 * smoothMinusDM / smoothATR : 0;
    const diSum_p = plusDI_p + minusDI_p;
    const dx_p = diSum_p > 0 ? 100 * Math.abs(plusDI_p - minusDI_p) / diSum_p : 0;

    tempData.push(new ATRAndADXChartData(data[p].date, smoothATR, null, plusDI_p, minusDI_p, data[p].close));

    // dxWindow accumulates DX[p..2p-1] for the ADX seed
    const dxWindow: number[] = [dx_p];

    let smoothADX = 0;
    let adxSeeded = false;

    for (let i = p + 1; i < n; i++) {
      smoothATR = (smoothATR * (p - 1) + rawTR[i]) / p;
      smoothPlusDM = (smoothPlusDM * (p - 1) + rawPlusDM[i]) / p;
      smoothMinusDM = (smoothMinusDM * (p - 1) + rawMinusDM[i]) / p;

      const plusDI = smoothATR > 0 ? 100 * smoothPlusDM / smoothATR : 0;
      const minusDI = smoothATR > 0 ? 100 * smoothMinusDM / smoothATR : 0;
      const diSum = plusDI + minusDI;
      const dx = diSum > 0 ? 100 * Math.abs(plusDI - minusDI) / diSum : 0;

      dxWindow.push(dx);

      let adxValue: number | null = null;

      if (!adxSeeded && dxWindow.length === p) {
        // ADX seed at bar 2p-1: simple average of DX[p..2p-1]
        smoothADX = dxWindow.reduce((sum, v) => sum + v, 0) / p;
        adxValue = smoothADX;
        adxSeeded = true;
      } else if (adxSeeded) {
        smoothADX = (smoothADX * (p - 1) + dx) / p;
        adxValue = smoothADX;
      }

      tempData.push(new ATRAndADXChartData(data[i].date, smoothATR, adxValue, plusDI, minusDI, data[i].close));
    }

    const refAddress = this.findStartAddressBasedOnDate(tempData, this.standardValues[0].date);
    if (refAddress === -1) {
      console.log('Insufficient data for ATR/ADX calculation. Could not find starting date: ' + this.standardValues[0].date);
      return null;
    }

    return tempData.slice(refAddress);
  }

  findStartAddressBasedOnDate(dataToEvaluate: ATRAndADXChartData[], dateToFind: string): number {
    for (let i = 0; i < dataToEvaluate.length; i++) {
      if (dataToEvaluate[i].dateOfClose === dateToFind) {
        return i;
      }
    }
    return -1;
  }
}
