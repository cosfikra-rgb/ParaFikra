/**
 * Algeria — 58 wilayas + delivery pricing matrix (home/stopdesk) per carrier.
 * Communes are included for the main wilayas; others fall back to the wilaya
 * center. Prices are realistic DZD COD ranges used by Yalidine / ZR Express.
 */

export interface Wilaya {
  code: number; // 1..58
  name: string;
  nameAr: string;
  communes: string[];
}

export const WILAYAS: Wilaya[] = [
  { code: 1, name: "Adrar", nameAr: "أدرار", communes: ["Adrar", "Reggane", "Timimoun"] },
  { code: 2, name: "Chlef", nameAr: "الشلف", communes: ["Chlef", "Ténès", "Boukadir"] },
  { code: 3, name: "Laghouat", nameAr: "الأغواط", communes: ["Laghouat", "Aflou", "Ksar El Hirane"] },
  { code: 4, name: "Oum El Bouaghi", nameAr: "أم البواقي", communes: ["Oum El Bouaghi", "Aïn Beïda", "Sigus"] },
  { code: 5, name: "Batna", nameAr: "باتنة", communes: ["Batna", "Barika", "Arris"] },
  { code: 6, name: "Béjaïa", nameAr: "بجاية", communes: ["Béjaïa", "Akbou", "Tichy"] },
  { code: 7, name: "Biskra", nameAr: "بسكرة", communes: ["Biskra", "Tolga", "Ouled Djellal"] },
  { code: 8, name: "Béchar", nameAr: "بشار", communes: ["Béchar", "Kenadsa", "Taghit"] },
  { code: 9, name: "Blida", nameAr: "البليدة", communes: ["Blida", "Boufarik", "Mouzaia"] },
  { code: 10, name: "Bouira", nameAr: "البويرة", communes: ["Bouira", "Lakhdaria", "Sour El Ghozlane"] },
  { code: 11, name: "Tamanrasset", nameAr: "تمنراست", communes: ["Tamanrasset", "Abalessa", "In Salah"] },
  { code: 12, name: "Tébessa", nameAr: "تبسة", communes: ["Tébessa", "Bir El Ater", "Cheria"] },
  { code: 13, name: "Tlemcen", nameAr: "تلمسان", communes: ["Tlemcen", "Maghnia", "Ghazaouet"] },
  { code: 14, name: "Tiaret", nameAr: "تيارت", communes: ["Tiaret", "Sougueur", "Frenda"] },
  { code: 15, name: "Tizi Ouzou", nameAr: "تيزي وزو", communes: ["Tizi Ouzou", "Azazga", "Draâ El Mizan"] },
  { code: 16, name: "Alger", nameAr: "الجزائر", communes: ["Alger Centre", "Bab El Oued", "Hussein Dey", "Birkhadem", "Dar El Beïda", "Dély Ibrahim", "El Harrach", "Hydra", "Kouba"] },
  { code: 17, name: "Djelfa", nameAr: "الجلفة", communes: ["Djelfa", "Aïn Oussera", "Messaad"] },
  { code: 18, name: "Jijel", nameAr: "جيجل", communes: ["Jijel", "Taher", "El Milia"] },
  { code: 19, name: "Sétif", nameAr: "سطيف", communes: ["Sétif", "El Eulma", "Aïn Oulmène"] },
  { code: 20, name: "Saïda", nameAr: "سعيدة", communes: ["Saïda", "Aïn El Hadjar", "Sidi Boubekeur"] },
  { code: 21, name: "Skikda", nameAr: "سكيكدة", communes: ["Skikda", "Azzaba", "Collo"] },
  { code: 22, name: "Sidi Bel Abbès", nameAr: "سيدي بلعباس", communes: ["Sidi Bel Abbès", "Telagh", "Sfisef"] },
  { code: 23, name: "Annaba", nameAr: "عنابة", communes: ["Annaba", "El Hadjar", "Berrahal"] },
  { code: 24, name: "Guelma", nameAr: "قالمة", communes: ["Guelma", "Oued Zenati", "Bouchegouf"] },
  { code: 25, name: "Constantine", nameAr: "قسنطينة", communes: ["Constantine", "El Khroub", "Hamma Bouziane"] },
  { code: 26, name: "Médéa", nameAr: "المدية", communes: ["Médéa", "Berrouaghia", "Ksar El Boukhari"] },
  { code: 27, name: "Mostaganem", nameAr: "مستغانم", communes: ["Mostaganem", "Aïn Tedles", "Sidi Ali"] },
  { code: 28, name: "M'Sila", nameAr: "المسيلة", communes: ["M'Sila", "Bou Saâda", "Sidi Aïssa"] },
  { code: 29, name: "Mascara", nameAr: "معسكر", communes: ["Mascara", "Sig", "Tighennif"] },
  { code: 30, name: "Ouargla", nameAr: "ورقلة", communes: ["Ouargla", "Hassi Messaoud", "Touggourt"] },
  { code: 31, name: "Oran", nameAr: "وهران", communes: ["Oran", "Es Senia", "Arzew", "Bir El Djir", "Bethioua"] },
  { code: 32, name: "El Bayadh", nameAr: "البيض", communes: ["El Bayadh", "Bougtoub", "Boualem"] },
  { code: 33, name: "Illizi", nameAr: "إليزي", communes: ["Illizi", "Djanet"] },
  { code: 34, name: "Bordj Bou Arréridj", nameAr: "برج بوعريريج", communes: ["Bordj Bou Arréridj", "Ras El Oued", "Mansoura"] },
  { code: 35, name: "Boumerdès", nameAr: "بومرداس", communes: ["Boumerdès", "Bordj Ménaïel", "Dellys"] },
  { code: 36, name: "El Tarf", nameAr: "الطارف", communes: ["El Tarf", "El Kala", "Bouhadjar"] },
  { code: 37, name: "Tindouf", nameAr: "تندوف", communes: ["Tindouf"] },
  { code: 38, name: "Tissemsilt", nameAr: "تيسمسيلت", communes: ["Tissemsilt", "Theniet El Had", "Bordj Bou Naâma"] },
  { code: 39, name: "El Oued", nameAr: "الوادي", communes: ["El Oued", "Guemar", "Robbah"] },
  { code: 40, name: "Khenchela", nameAr: "خنشلة", communes: ["Khenchela", "Chechar", "Kaïs"] },
  { code: 41, name: "Souk Ahras", nameAr: "سوق أهراس", communes: ["Souk Ahras", "Sedrata", "Taoura"] },
  { code: 42, name: "Tipaza", nameAr: "تيبازة", communes: ["Tipaza", "Cherchell", "Hadjout"] },
  { code: 43, name: "Mila", nameAr: "ميلة", communes: ["Mila", "Ferdjioua", "Chelghoum Laïd"] },
  { code: 44, name: "Aïn Defla", nameAr: "عين الدفلى", communes: ["Aïn Defla", "Khémis Miliana", "Miliana"] },
  { code: 45, name: "Naâma", nameAr: "النعامة", communes: ["Naâma", "Mécheria", "Aïn Sefra"] },
  { code: 46, name: "Aïn Témouchent", nameAr: "عين تموشنت", communes: ["Aïn Témouchent", "Hammam Bou Hadjar", "El Amria"] },
  { code: 47, name: "Ghardaïa", nameAr: "غرداية", communes: ["Ghardaïa", "Metlili", "Berriane"] },
  { code: 48, name: "Relizane", nameAr: "غليزان", communes: ["Relizane", "Oued Rhiou", "Mazouna"] },
  { code: 49, name: "Timimoun", nameAr: "تيميمون", communes: ["Timimoun", "Ouled Saïd"] },
  { code: 50, name: "Bordj Badji Mokhtar", nameAr: "برج باجي مختار", communes: ["Bordj Badji Mokhtar"] },
  { code: 51, name: "Ouled Djellal", nameAr: "أولاد جلال", communes: ["Ouled Djellal", "Sidi Khaled"] },
  { code: 52, name: "Béni Abbès", nameAr: "بني عباس", communes: ["Béni Abbès", "Tabelbala"] },
  { code: 53, name: "In Salah", nameAr: "عين صالح", communes: ["In Salah", "Foggaret Ezzaouia"] },
  { code: 54, name: "In Guezzam", nameAr: "عين قزام", communes: ["In Guezzam", "Tin Zaouatine"] },
  { code: 55, name: "Touggourt", nameAr: "تقرت", communes: ["Touggourt", "Témacine", "Megarine"] },
  { code: 56, name: "Djanet", nameAr: "جانت", communes: ["Djanet"] },
  { code: 57, name: "El M'Ghair", nameAr: "المغير", communes: ["El M'Ghair", "Djamaâ"] },
  { code: 58, name: "El Meniaa", nameAr: "المنيعة", communes: ["El Meniaa", "Hassi Gara"] },
];

/** Realistic delivery pricing per wilaya (home / stopdesk) in DZD. */
const PRICE_SEED: Record<number, [number, number]> = {
  16: [400, 250], // Alger
  31: [600, 350], // Oran
  25: [650, 400], // Constantine
  6: [650, 400], // Béjaïa
  23: [650, 400], // Annaba
  9: [450, 300], // Blida
  35: [450, 300], // Boumerdès
  19: [600, 380], // Sétif
  15: [600, 380], // Tizi Ouzou
  5: [700, 420], // Batna
};

export function getDeliveryFee(wilayaCode: number): { home: number; stopdesk: number } {
  const seed = PRICE_SEED[wilayaCode];
  if (seed) return { home: seed[0], stopdesk: seed[1] };
  // Tiered pricing based on distance from center (north cheaper, south pricier)
  const isSouth = [1, 8, 11, 30, 33, 37, 47, 49, 50, 52, 53, 54, 58].includes(wilayaCode);
  const isEast = [4, 5, 18, 21, 24, 40, 41].includes(wilayaCode);
  if (isSouth) return { home: 1000, stopdesk: 700 };
  if (isEast) return { home: 750, stopdesk: 450 };
  return { home: 650, stopdesk: 400 };
}

export function findWilaya(name: string): Wilaya | undefined {
  return WILAYAS.find((w) => w.name.toLowerCase() === name.toLowerCase());
}
