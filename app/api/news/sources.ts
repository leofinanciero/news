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

export function feedQueries(topic: string, language: string, days: number) {
  const general = queries(topic, language, days);
  if (topic !== initial) return general;

  const extra = sourceGroups
    .filter((group) => group.languages.includes(language.slice(0, 2)))
    .map(({ domains, topic }) => {
      const sites = domains.map((domain) => "site:" + domain).join(" OR ");
      return "(" + sites + ") " + topic + " when:" + (days || 1) + "d";
    });

  return [...general, ...extra];
}
