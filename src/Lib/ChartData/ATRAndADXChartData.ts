export default class ATRAndADXChartData {
  constructor(
    public dateOfClose: string,
    public atrValue: number | null,
    public adxValue: number | null,
    public plusDI: number | null,
    public minusDI: number | null
  ) {}
}
