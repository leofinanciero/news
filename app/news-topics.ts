export const googleNewsTopics = {
  "U.S.": "CAAqIggKIhxDQkFTRHdvSkwyMHZNRGxqTjNjd0VnSmxiaWdBUAE",
  World: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pWVXlnQVAB",
  Local: "CAAqHAgKIhZDQklTQ2pvSWJHOWpZV3hmZGpJb0FBUAE",
  Business: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB",
  Technology: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pWVXlnQVAB",
  Entertainment: "CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtVnVHZ0pWVXlnQVAB",
  Sports: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB",
  Science: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pWVXlnQVAB",
  Health: "CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtVnVLQUFQAQ",
} as const;

const translatedTopics = {
  en: [
    "U.S.",
    "World",
    "Local",
    "Business",
    "Technology",
    "Entertainment",
    "Sports",
    "Science",
    "Health",
  ],
  es: [
    "EE. UU.",
    "Mundo",
    "Local",
    "Negocios",
    "Tecnología",
    "Entretenimiento",
    "Deportes",
    "Ciencia",
    "Salud",
  ],
  fr: [
    "États-Unis",
    "Monde",
    "Actualités locales",
    "Économie",
    "Technologie",
    "Divertissement",
    "Sports",
    "Sciences",
    "Santé",
  ],
  de: [
    "USA",
    "Welt",
    "Lokales",
    "Wirtschaft",
    "Technologie",
    "Unterhaltung",
    "Sport",
    "Wissenschaft",
    "Gesundheit",
  ],
  it: [
    "Stati Uniti",
    "Mondo",
    "Notizie locali",
    "Economia",
    "Tecnologia",
    "Intrattenimento",
    "Sport",
    "Scienza",
    "Salute",
  ],
  pt: [
    "EUA",
    "Mundo",
    "Notícias locais",
    "Negócios",
    "Tecnologia",
    "Entretenimento",
    "Esportes",
    "Ciência",
    "Saúde",
  ],
  ja: [
    "米国",
    "世界",
    "地域",
    "ビジネス",
    "テクノロジー",
    "エンタメ",
    "スポーツ",
    "科学",
    "健康",
  ],
} satisfies Record<string, string[]>;

export function topicLabel(topic: string, language: string) {
  const index = Object.keys(googleNewsTopics).indexOf(topic);
  const labels =
    translatedTopics[language.slice(0, 2) as keyof typeof translatedTopics];
  return labels?.[index] ?? topic;
}
