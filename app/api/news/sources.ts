import { initial, queries } from "../../editions";

const sourceGroups = [
  {
    languages: ["en"],
    domains: ["reuters.com", "apnews.com", "bbc.com", "cnbc.com"],
    topic: "(economy OR inflation OR markets OR trade)",
  },
  {
    languages: ["en"],
    domains: ["mexiconewsdaily.com", "mexicobusiness.news", "reuters.com"],
    topic: "Mexico (economy OR peso OR Banxico OR trade)",
  },
  {
    languages: ["es"],
    domains: [
      "eleconomista.com.mx",
      "elfinanciero.com.mx",
      "expansion.mx",
      "elpais.com",
      "bbc.com",
      "efe.com",
    ],
    topic: "(economía OR mercados OR inflación OR Banxico OR comercio)",
  },
];

const newsDomains: Record<string, string[]> = {
  en: ["reuters.com", "apnews.com", "bbc.com", "npr.org", "theguardian.com"],
  es: [
    "efe.com",
    "elpais.com",
    "bbc.com",
    "eluniversal.com.mx",
    "animalpolitico.com",
  ],
  fr: ["france24.com", "rfi.fr", "lemonde.fr", "francetvinfo.fr"],
  de: ["tagesschau.de", "dw.com", "zdfheute.de", "deutschlandfunk.de"],
  it: ["ansa.it", "rainews.it", "ilpost.it", "repubblica.it"],
  pt: ["agenciabrasil.ebc.com.br", "rtp.pt", "g1.globo.com", "publico.pt"],
  ja: ["nhk.or.jp", "kyodonews.jp", "asahi.com", "mainichi.jp"],
};

export function feedQueries(topic: string, language: string, days: number) {
  const general = queries(topic, language, days);
  if (topic !== initial) {
    const domains = newsDomains[language.slice(0, 2)];
    if (!domains) return general;
    const query = general.at(-1)!;
    const sites = domains.map((domain) => "site:" + domain).join(" OR ");
    return [...general, "(" + sites + ") (" + query + ")"];
  }

  const extra = sourceGroups
    .filter((group) => group.languages.includes(language.slice(0, 2)))
    .map(({ domains, topic }) => {
      const sites = domains.map((domain) => "site:" + domain).join(" OR ");
      return "(" + sites + ") " + topic + " when:" + (days || 1) + "d";
    });

  return [...general, ...extra];
}
