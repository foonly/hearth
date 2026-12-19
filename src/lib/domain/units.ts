export type WeightUnit = "kg" | "lbs";

const KG_TO_LBS = 2.2046226218;
const CM_TO_INCHES = 0.3937007874;
const KM_TO_MILES = 0.6213711922;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}

export function lbsToKg(lbs: number): number {
  return lbs / KG_TO_LBS;
}

export function cmToInches(cm: number): number {
  return cm * CM_TO_INCHES;
}

export function inchesToCm(inches: number): number {
  return inches / CM_TO_INCHES;
}

export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  const val = unit === "lbs" ? kgToLbs(kg) : kg;
  return Math.round(val * 10) / 10;
}

export function fromDisplayWeight(value: number, unit: WeightUnit): number {
  return unit === "lbs" ? lbsToKg(value) : value;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${toDisplayWeight(kg, unit).toFixed(1)} ${unit}`;
}

export function formatWeightDelta(deltaKg: number, unit: WeightUnit): string {
  const val = toDisplayWeight(deltaKg, unit);
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1)} ${unit}`;
}

export function toDisplayLength(cm: number, unit: WeightUnit): number {
  const val = unit === "lbs" ? cmToInches(cm) : cm;
  return Math.round(val * 10) / 10;
}

export function fromDisplayLength(value: number, unit: WeightUnit): number {
  return unit === "lbs" ? inchesToCm(value) : value;
}

export function getLengthUnit(unit: WeightUnit): "cm" | "in" {
  return unit === "lbs" ? "in" : "cm";
}

export function kmToMiles(km: number): number {
  return km * KM_TO_MILES;
}

export function milesToKm(miles: number): number {
  return miles / KM_TO_MILES;
}

export function toDisplayDistance(km: number, unit: WeightUnit): number {
  const val = unit === "lbs" ? kmToMiles(km) : km;
  return Math.round(val * 100) / 100;
}

export function fromDisplayDistance(value: number, unit: WeightUnit): number {
  return unit === "lbs" ? milesToKm(value) : value;
}

export function getDistanceUnit(unit: WeightUnit): "km" | "mi" {
  return unit === "lbs" ? "mi" : "km";
}
