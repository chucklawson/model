import OBVChartData from './OBVChartData';
import type HistoricalPriceFull_V3 from '../HistoricalPriceFull_V3';

export default class OBVChartEntries {
  standardValues: HistoricalPriceFull_V3[];
  fullYearOfDataValues: HistoricalPriceFull_V3[];

  constructor(
    standardValuesIn: HistoricalPriceFull_V3[],
    fullYearOfDataValuesIn: HistoricalPriceFull_V3[]
  ) {
    this.standardValues = standardValuesIn;
    this.fullYearOfDataValues = fullYearOfDataValuesIn;
  }

  generateOBVValues(): OBVChartData[] | null {
    if (!this.fullYearOfDataValues || this.fullYearOfDataValues.length < 2) return null;

    const displayDates = new Set(this.standardValues.map(b => b.date));

    // Compute OBV across the full year for a meaningful cumulative baseline
    const data = this.fullYearOfDataValues;
    let obv = 0;
    const result: OBVChartData[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i > 0) {
        const curr = data[i].close;
        const prev = data[i - 1].close;
        if (curr > prev) {
          obv += data[i].volume;
        } else if (curr < prev) {
          obv -= data[i].volume;
        }
        // equal close → OBV unchanged
      }

      if (displayDates.has(data[i].date)) {
        result.push(new OBVChartData(data[i].date, obv));
      }
    }

    return result.length > 0 ? result : null;
  }
}
