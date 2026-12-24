export const initial = "Economía y finanzas · México y el mundo";
export const editions = {
  "US/en": "Estados Unidos · English",
  "US/es-419": "Estados Unidos · Español",
  "MX/es-419": "México · Español",
  "ES/es": "España · Español",
  "AR/es-419": "Argentina · Español",
  "CL/es-419": "Chile · Español",
  "CO/es-419": "Colombia · Español",
  "PE/es-419": "Perú · Español",
  "GB/en": "Reino Unido · English",
  "CA/en": "Canadá · English",
  "CA/fr": "Canadá · Français",
  "AU/en": "Australia · English",
  "IN/en": "India · English",
  "SG/en": "Singapur · English",
  "FR/fr": "Francia · Français",
  "DE/de": "Alemania · Deutsch",
  "IT/it": "Italia · Italiano",
  "BR/pt-419": "Brasil · Português",
  "PT/pt-150": "Portugal · Português",
  "JP/ja": "Japón · 日本語",
};
const chips = [
  "Exploración espacial",
  "Tecnología",
  "Economía",
  "Ciencia",
  "Deportes",
  "Diseño",
];
const translations: Record<string, string[]> = {
  en: [
    "space exploration",
    "technology",
    "economy",
    "science",
    "sports",
    "design",
    "Mexico",
    "global economy",
    "global markets",
    "Mexican peso",
  ],
  es: [
    ...chips,
    "México",
    "economía mundial",
    "mercados internacionales",
    "peso mexicano",
  ],
  fr: [
    "exploration spatiale",
    "technologie",
    "économie",
    "sciences",
    "sport",
    "design",
    "Mexique",
    "économie mondiale",
    "marchés financiers",
    "peso mexicain",
  ],
  de: [
    "Raumfahrt",
    "Technologie",
    "Wirtschaft",
    "Wissenschaft",
    "Sport",
    "Design",
    "Mexiko",
    "Weltwirtschaft",
    "Finanzmärkte",
    "mexikanischer Peso",
  ],
  it: [
    "esplorazione spaziale",
    "tecnologia",
    "economia",
    "scienza",
    "sport",
    "design",
    "Messico",
    "economia mondiale",
    "mercati finanziari",
    "peso messicano",
  ],
  pt: [
    "exploração espacial",
    "tecnologia",
    "economia",
    "ciência",
    "esportes",
    "design",
    "México",
    "economia mundial",
    "mercados financeiros",
    "peso mexicano",
  ],
  ja: [
    "宇宙探査",
    "技術",
    "経済",
    "科学",
    "スポーツ",
    "デザイン",
    "メキシコ",
    "世界経済",
    "金融市場",
    "メキシコペソ",
  ],
};
export function queries(topic: string, hl: string, days: number) {
  const terms = translations[hl.slice(0, 2)] ?? translations.en;
  const window = days ? " when:" + days + "d" : "";
  if (topic === initial) {
    const [, , economy, , , , mexico, world, markets, peso] = terms;
    return [
      mexico + " " + economy + " when:" + (days || 1) + "d",
      '"' +
        peso +
        '" OR Banxico OR "' +
        mexico +
        " " +
        economy +
        '" when:' +
        (days || 7) +
        "d",
      '"' + world + '" OR "' + markets + '" when:' + (days || 1) + "d",
    ];
  }
  const q = terms[chips.indexOf(topic)] ?? topic;
  if (/\b(?:when|before|after):/.test(q)) return [q];
  return [...new Set([q + " when:1h", q + window])];
}
