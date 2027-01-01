export default class ATRAndADXChartData {
  dateOfClose: string;
  atrValue: number | null;
  adxValue: number | null;
  plusDI: number | null;
  minusDI: number | null;
  closingPrice: number | null;

  constructor(
    dateOfClose: string,
    atrValue: number | null,
    adxValue: number | null,
    plusDI: number | null,
    minusDI: number | null,
    closingPrice: number | null = null
  ) {
    this.dateOfClose = dateOfClose;
    this.atrValue = atrValue;
    this.adxValue = adxValue;
    this.plusDI = plusDI;
    this.minusDI = minusDI;
    this.closingPrice = closingPrice;
  }
}
