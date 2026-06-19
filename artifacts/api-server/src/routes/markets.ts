import { Router } from "express";
import axios from "axios";

const router = Router();

const SYMBOLS = [
  { symbol: "BTCUSDT", name: "Bitcoin", code: "BTC", icon: "https://cryptologos.cc/logos/bitcoin-btc-logo.png" },
  { symbol: "ETHUSDT", name: "Ethereum", code: "ETH", icon: "https://cryptologos.cc/logos/ethereum-eth-logo.png" },
  { symbol: "SOLUSDT", name: "Solana", code: "SOL", icon: "https://cryptologos.cc/logos/solana-sol-logo.png" },
  { symbol: "LTCUSDT", name: "Litecoin", code: "LTC", icon: "https://cryptologos.cc/logos/litecoin-ltc-logo.png" },
  { symbol: "BNBUSDT", name: "BNB", code: "BNB", icon: "https://cryptologos.cc/logos/bnb-bnb-logo.png" },
  { symbol: "XRPUSDT", name: "XRP", code: "XRP", icon: "https://cryptologos.cc/logos/xrp-xrp-logo.png" },
  { symbol: "ADAUSDT", name: "Cardano", code: "ADA", icon: "https://cryptologos.cc/logos/cardano-ada-logo.png" },
  { symbol: "DOGEUSDT", name: "Dogecoin", code: "DOGE", icon: "https://cryptologos.cc/logos/dogecoin-doge-logo.png" },
];

router.get("/", async (req, res) => {
  try {
    const symbolList = JSON.stringify(SYMBOLS.map((s) => s.symbol));
    const resp = await axios.get("https://api.binance.com/api/v3/ticker/24hr", {
      params: { symbols: symbolList },
      timeout: 5000,
    });
    const data = resp.data as Array<{
      symbol: string;
      lastPrice: string;
      priceChange: string;
      priceChangePercent: string;
      volume: string;
    }>;
    const result = data.map((ticker) => {
      const meta = SYMBOLS.find((s) => s.symbol === ticker.symbol)!;
      return {
        symbol: meta.code,
        name: meta.name,
        price: parseFloat(ticker.lastPrice),
        change24h: parseFloat(ticker.priceChange),
        changePercent24h: parseFloat(ticker.priceChangePercent),
        volume24h: parseFloat(ticker.volume),
        iconUrl: meta.icon,
      };
    });
    res.json(result);
  } catch (err) {
    req.log.error(err, "Failed to fetch Binance prices");
    // Return mock data if Binance API fails
    res.json([
      { symbol: "BTC", name: "Bitcoin", price: 62365.69, change24h: -3411.08, changePercent24h: -5.47, volume24h: 28000000000, iconUrl: "https://cryptologos.cc/logos/bitcoin-btc-logo.png" },
      { symbol: "ETH", name: "Ethereum", price: 1675.84, change24h: -96.27, changePercent24h: -5.74, volume24h: 12000000000, iconUrl: "https://cryptologos.cc/logos/ethereum-eth-logo.png" },
      { symbol: "SOL", name: "Solana", price: 68.70, change24h: -4.74, changePercent24h: -6.91, volume24h: 3000000000, iconUrl: "https://cryptologos.cc/logos/solana-sol-logo.png" },
      { symbol: "LTC", name: "Litecoin", price: 43.09, change24h: -0.93, changePercent24h: -2.16, volume24h: 500000000, iconUrl: "https://cryptologos.cc/logos/litecoin-ltc-logo.png" },
      { symbol: "BNB", name: "BNB", price: 572.70, change24h: -14.62, changePercent24h: -2.55, volume24h: 2000000000, iconUrl: "https://cryptologos.cc/logos/bnb-bnb-logo.png" },
      { symbol: "XRP", name: "XRP", price: 1.13, change24h: -0.037, changePercent24h: -3.27, volume24h: 5000000000, iconUrl: "https://cryptologos.cc/logos/xrp-xrp-logo.png" },
    ]);
  }
});

router.get("/sentiment", async (req, res) => {
  try {
    // Fear & Greed Index from alternative.me
    const resp = await axios.get("https://api.alternative.me/fng/?limit=1", { timeout: 5000 });
    const fng = resp.data.data[0];
    res.json({
      value: parseInt(fng.value),
      label: fng.value_classification,
      updatedAt: new Date(parseInt(fng.timestamp) * 1000).toISOString(),
    });
  } catch {
    res.json({ value: 33, label: "Fear", updatedAt: new Date().toISOString() });
  }
});

export default router;
