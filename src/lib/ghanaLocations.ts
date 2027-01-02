export const GHANA_REGION_CITIES: Record<string, string[]> = {
  "Greater Accra": [
    "Accra",
    "East Legon",
    "Airport Residential",
    "Osu",
    "Cantonments",
    "Labone",
    "Spintex",
    "Tema",
    "Sakumono",
    "Teshie",
    "Nungua",
    "Madina",
    "Adenta",
    "Haatso",
    "Legon",
    "Dzorwulu",
    "Achimota",
    "Dansoman",
    "Kaneshie",
    "Weija",
    "Kasoa",
    "Oyibi",
    "Prampram",
    "Dodowa",
  ],
  Ashanti: [
    "Kumasi",
    "Obuasi",
    "Ejisu",
    "Mampong",
    "Konongo",
    "Bekwai",
    "Offinso",
    "Agogo",
    "Tafo",
    "Suame",
    "Asokwa",
    "Ahodwo",
    "Santasi",
    "Adum",
  ],
  Western: [
    "Sekondi-Takoradi",
    "Takoradi",
    "Sekondi",
    "Tarkwa",
    "Axim",
    "Prestea",
    "Bogoso",
    "Elubo",
    "Shama",
    "Daboase",
  ],
  "Western North": [
    "Sefwi Wiawso",
    "Bibiani",
    "Enchi",
    "Juaboso",
    "Bodi",
    "Akontombra",
    "Essam",
  ],
  Central: [
    "Cape Coast",
    "Kasoa",
    "Winneba",
    "Swedru",
    "Saltpond",
    "Elmina",
    "Mankessim",
    "Dunkwa-on-Offin",
    "Assin Fosu",
    "Twifo Praso",
  ],
  Eastern: [
    "Koforidua",
    "Nsawam",
    "Suhum",
    "Nkawkaw",
    "Akosombo",
    "Somanya",
    "Aburi",
    "Akim Oda",
    "Kibi",
    "Begoro",
    "Asamankese",
    "Mpraeso",
  ],
  Volta: [
    "Ho",
    "Hohoe",
    "Keta",
    "Kpando",
    "Aflao",
    "Sogakope",
    "Akatsi",
    "Anloga",
    "Dzodze",
    "Peki",
  ],
  Oti: [
    "Dambai",
    "Jasikan",
    "Kadjebi",
    "Nkwanta",
    "Kete Krachi",
    "Worawora",
  ],
  Northern: [
    "Tamale",
    "Yendi",
    "Savelugu",
    "Bimbilla",
    "Tolon",
    "Karaga",
    "Walewale",
    "Kpandai",
  ],
  Savannah: [
    "Damongo",
    "Salaga",
    "Bole",
    "Sawla",
    "Buipe",
    "Daboya",
  ],
  "North East": [
    "Nalerigu",
    "Gambaga",
    "Walewale",
    "Bunkpurugu",
    "Chereponi",
  ],
  "Upper East": [
    "Bolgatanga",
    "Navrongo",
    "Bawku",
    "Zebilla",
    "Sandema",
    "Paga",
    "Bongo",
  ],
  "Upper West": [
    "Wa",
    "Tumu",
    "Lawra",
    "Jirapa",
    "Nandom",
    "Nadowli",
    "Hamile",
  ],
  Bono: [
    "Sunyani",
    "Berekum",
    "Dormaa Ahenkro",
    "Wenchi",
    "Sampa",
    "Nkoranza",
  ],
  "Bono East": [
    "Techiman",
    "Kintampo",
    "Atebubu",
    "Nkoranza",
    "Yeji",
    "Prang",
  ],
  Ahafo: [
    "Goaso",
    "Bechem",
    "Duayaw Nkwanta",
    "Hwidiem",
    "Mim",
    "Kenyasi",
  ],
};

export const GHANA_REGIONS = Object.keys(GHANA_REGION_CITIES);

export function getCitiesForRegion(region: string): string[] {
  return GHANA_REGION_CITIES[region] || GHANA_REGION_CITIES["Greater Accra"];
}

export function formatGhanaDigitalAddress(value: string): string {
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const letters = cleaned.slice(0, 2).replace(/[^A-Z]/g, "");
  const restDigits = cleaned.slice(letters.length).replace(/\D/g, "").slice(0, 8);

  if (!letters) return "";
  if (restDigits.length === 0) return letters;
  if (restDigits.length <= 3) return `${letters}-${restDigits}`;
  if (restDigits.length <= 7) {
    return `${letters}-${restDigits.slice(0, 3)}-${restDigits.slice(3)}`;
  }
  return `${letters}-${restDigits.slice(0, 4)}-${restDigits.slice(4, 8)}`;
}

export function isValidGhanaDigitalAddress(value: string): boolean {
  const cleaned = value.trim().toUpperCase();
  if (!cleaned) return true;
  return /^[A-Z]{2}-\d{3,4}-\d{4}$/.test(cleaned);
}
