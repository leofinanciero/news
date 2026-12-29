import type { Article } from "../../news";

const nonNewsPatterns = [
  /^(?:flight (?:schedules?|status|tracker|arrivals|departures)|horarios? de vuelos?|estado de vuelos?)\b/i,
  /\b(?:flight schedule|horario de vuelos?)\s*(?:[|–—:-]\s*)?(?:[A-Z]{3}[-/][A-Z]{3}|[A-Z][a-z]+ \d{4}|\d{4}[-/]\d{1,2})\b/u,

  /\b(?:bond price and quote|stock price and chart|share price and chart|historical (?:prices|data)|live price chart|real[- ]time (?:quotes|prices|rates)|stock screener|currency converter|exchange rate calculator)\b/i,
  /\b(?:cotizaciones en tiempo real|histórico de cotizaciones|gráfico de cotización|conversor de (?:monedas|divisas)|cours en temps réel|historique des cours|rechner für wechselkurse|cotações em tempo real|conversor de moedas)\b/i,
  /(?:^|[:|–—]\s*)(?:convert\s+\d|convierte\s+\d|form\s+(?:4 |FWP |[0-9]+-[KQ] ))/i,
  /\b(?:size, trends and forecast to|market size (?:and|&) forecast|buy now and save|shop now|use (?:promo )?code)\b/i,
  /\b(?:stock price|share price|bond price|crypto price|exchange rate|cotización|preço da ação|cours de l’action)\s*(?:today|live|hoy|ao vivo)?\s*[-–—|:]?\s*(?:chart|history|quote|gráfico|histórico)?\s*$/i,
  /^(?:price of |precio de |cotización de )?(?:dollar|dólar|bitcoin|btc|eth|usd\/?mxn|oro|gold)(?:\s+\w+){0,3}\s+(?:today|hoy|agora|live)(?:\s*[:\-–—]\s*[\d$€%.,]+(?:\s*\w+)?)?$/i,
  /\b(?:terms you should know|glossary of|glosario de)\b/i,
  /^(?:live scores?|scoreboard|marcadores en vivo|calendario de partidos|horoscope|horóscopo|daily crossword|crucigrama)\b/i,
  /^(?:reposts by |posts by |republicaciones de )|^.{1,65}\s+\(@[a-z0-9_]+\)$/i,
];

const socialPromotion =
  /\b(?:follow us|subscribe now|join us|giveaway|watch the full episode|see part \d+ of|tune in|your thoughts|síguenos|suscríbete|sorteo|mira el episodio completo)\b/i;
const reportedEvent =
  /\b(?:announc(?:e|es|ed)|confirm(?:s|ed)|report(?:s|ed)|approv(?:es?|ed)|reject(?:s|ed)|cancel(?:s|led|ed)|launch(?:es|ed)|publish(?:es|ed)|rais(?:es|ed)|cut(?:s)?|ros[ea]|fell|drop(?:s|ped)|hit(?:s)?|found|discover(?:s|ed)|warn(?:s|ed)|sign(?:s|ed)|win(?:s)?|won|defeat(?:s|ed)|clinch(?:es|ed)|ruled|died|resign(?:s|ed)|arrest(?:s|ed)|anunci[aoó]|confirm[aoó]|inform[aoó]|aprob[aoó]|rechaz[aoó]|cancel[aoó]|public[aoó]|subi[oó]|baj[oó]|aument[oó]|cay[oó]|gan[oó]|falleci[oó]|annonc(?:e|é)|confirm(?:e|é)|kündigt|meldet|bestätigt|annuncia|conferma|anunciou|confirmou|aprovou)\b/iu;
const eastAsianEvent =
  /発表|報告|確認|承認|発見|上昇|下落|優勝|逮捕|辞任|死亡/u;

export function isNewsArticle({
  title,
  source,
}: Pick<Article, "title" | "source">) {
  if (nonNewsPatterns.some((pattern) => pattern.test(title))) return false;
  if (source !== "X") return true;

  // X also indexes profiles, conversations, advertising and fan reactions.
  const text = title.replace(/https?:\/\/\S+|[@#][\p{L}\p{N}_]+/gu, " ").trim();
  if (socialPromotion.test(text)) return false;
  return (
    (/\p{Script=Han}|\p{Script=Hiragana}/u.test(text) &&
      eastAsianEvent.test(text)) ||
    (text.split(/\s+/).length >= 8 && reportedEvent.test(text))
  );
}
