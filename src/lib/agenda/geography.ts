import { normalizeIdentity } from "./policy";
const names: Record<string, string> = {
  "united states": "US",
  "united states of america": "US",
  usa: "US",
  "estados unidos": "US",
  mexico: "MX",
  brasil: "BR",
  brazil: "BR",
  peru: "PE",
  chile: "CL",
  argentina: "AR",
  colombia: "CO",
  ecuador: "EC",
  panama: "PA",
  "costa rica": "CR",
  guatemala: "GT",
  "el salvador": "SV",
  honduras: "HN",
  nicaragua: "NI",
  "republica dominicana": "DO",
  "dominican republic": "DO",
  "puerto rico": "PR",
  uruguay: "UY",
  paraguay: "PY",
  bolivia: "BO",
};
export function countryCode(value: string) {
  return /^[A-Z]{2}$/.test(value) ? value : (names[normalizeIdentity(value)] ?? null);
}
