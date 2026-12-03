export default class OBVChartData {
  dateOfClose: string;
  obvValue: number | null;

  constructor(dateOfClose: string, obvValue: number | null) {
    this.dateOfClose = dateOfClose;
    this.obvValue = obvValue;
  }
}
