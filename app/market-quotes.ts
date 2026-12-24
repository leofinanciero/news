export const indices = [
  "BMV:ME",
  "SP:SPX",
  "NASDAQ:NDX",
  "DJ:DJI",
  "TVC:RUT",
  "TVC:UKX",
  "XETR:DAX",
  "TVC:SX5E",
  "EURONEXT:PX1",
  "TVC:NI225",
  "HSI:HSI",
  "SSE:000001",
  "BMFBOVESPA:IBOV",
];

export const blueChips = [
  "NASDAQ:NVDA",
  "NASDAQ:MSFT",
  "NASDAQ:AAPL",
  "NASDAQ:AMZN",
  "NYSE:JPM",
  "BMV:WALMEX",
  "BMV:AMX/B",
  "BMV:GFNORTE/O",
];

export const otherMarkets = [
  { label: "USD/MXN", symbols: ["FX_IDC:USDMXN", "OANDA:USDMXN"] },
  { label: "XAU/USD", symbols: ["OANDA:XAUUSD", "TVC:GOLD"] },
  { label: "WTI", symbols: ["TVC:USOIL", "OANDA:WTICOUSD"] },
  { label: "BTC/USD", symbols: ["BITSTAMP:BTCUSD", "COINBASE:BTCUSD"] },
];

export type Quote = {
  label: string;
  name: string;
  price: number;
  change: number | null;
  currency: string | null;
};
