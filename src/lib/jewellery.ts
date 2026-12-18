// Catalog of Indian jewellery types, split by metal, with English + Hindi labels.
// `key` is stored in the DB; labels are display-only and localised.

export type Metal = "GOLD" | "SILVER";

export interface JewelleryType {
  key: string;
  en: string;
  hi: string;
}

export const GOLD_TYPES: JewelleryType[] = [
  { key: "necklace", en: "Necklace", hi: "हार / नेकलेस" },
  { key: "haar", en: "Haar / Sita Haar", hi: "सीता हार" },
  { key: "chain", en: "Chain", hi: "चेन" },
  { key: "mangalsutra", en: "Mangalsutra", hi: "मंगलसूत्र" },
  { key: "earrings", en: "Earrings", hi: "कान की बाली" },
  { key: "jhumka", en: "Jhumka", hi: "झुमका" },
  { key: "tops", en: "Tops / Studs", hi: "टॉप्स" },
  { key: "bangles", en: "Bangles", hi: "चूड़ी" },
  { key: "kada", en: "Kada", hi: "कड़ा" },
  { key: "bracelet", en: "Bracelet", hi: "ब्रेसलेट" },
  { key: "ring", en: "Ring", hi: "अंगूठी" },
  { key: "pendant", en: "Pendant / Locket", hi: "लॉकेट" },
  { key: "nose_ring", en: "Nose Ring / Nath", hi: "नथ" },
  { key: "nose_pin", en: "Nose Pin", hi: "लौंग" },
  { key: "maang_tikka", en: "Maang Tikka", hi: "मांग टीका" },
  { key: "bajuband", en: "Bajuband (Armlet)", hi: "बाजूबंद" },
  { key: "payal_gold", en: "Anklet (Payal)", hi: "पायल" },
  { key: "bichiya_gold", en: "Toe Ring", hi: "बिछिया" },
  { key: "kamarband", en: "Waist Chain (Kamarband)", hi: "कमरबंद" },
  { key: "coin", en: "Coin", hi: "सिक्का" },
  { key: "biscuit", en: "Biscuit / Bar", hi: "बिस्किट / बार" },
  { key: "set", en: "Full Set", hi: "पूरा सेट" },
  { key: "other_gold", en: "Other", hi: "अन्य" },
];

export const SILVER_TYPES: JewelleryType[] = [
  { key: "payal", en: "Anklet (Payal)", hi: "पायल" },
  { key: "bichiya", en: "Toe Ring (Bichiya)", hi: "बिछिया" },
  { key: "kada_silver", en: "Kada", hi: "कड़ा" },
  { key: "bracelet_silver", en: "Bracelet", hi: "ब्रेसलेट" },
  { key: "chain_silver", en: "Chain", hi: "चेन" },
  { key: "ring_silver", en: "Ring", hi: "अंगूठी" },
  { key: "kamarband_silver", en: "Waist Chain (Kamarband)", hi: "कमरबंद" },
  { key: "necklace_silver", en: "Necklace", hi: "हार" },
  { key: "bangles_silver", en: "Bangles", hi: "चूड़ी" },
  { key: "coin_silver", en: "Coin", hi: "सिक्का" },
  { key: "utensils", en: "Utensils (Bartan)", hi: "बर्तन" },
  { key: "thali", en: "Thali / Plate", hi: "थाली" },
  { key: "glass", en: "Glass / Tumbler", hi: "गिलास" },
  { key: "katori", en: "Bowl (Katori)", hi: "कटोरी" },
  { key: "diya", en: "Diya / Lamp", hi: "दीया" },
  { key: "idol", en: "Idol (Murti)", hi: "मूर्ति" },
  { key: "bar_silver", en: "Bar / Brick", hi: "सिल्ली / बार" },
  { key: "other_silver", en: "Other", hi: "अन्य" },
];

export const TYPES_BY_METAL: Record<Metal, JewelleryType[]> = {
  GOLD: GOLD_TYPES,
  SILVER: SILVER_TYPES,
};

const ALL_TYPES = [...GOLD_TYPES, ...SILVER_TYPES];

export function jewelleryLabel(key: string, lang: "en" | "hi"): string {
  const found = ALL_TYPES.find((t) => t.key === key);
  if (!found) return key;
  return found[lang];
}

/** Purity presets (%) offered wherever purity is picked; "Other" allows a typed value. */
export const PURITY_PRESETS = ["75", "84", "91.6", "99.5"];
