import axios from "axios";
import crypto from "crypto";

const BASE = "https://api.binance.com";
const API_KEY = process.env.BINANCE_API_KEY ?? "";
const API_SECRET = process.env.BINANCE_API_SECRET ?? "";

function sign(query: string): string {
  return crypto.createHmac("sha256", API_SECRET).update(query).digest("hex");
}

export async function getBinancePrices(symbols: string[]): Promise<Record<string, string>> {
  try {
    const resp = await axios.get(`${BASE}/api/v3/ticker/24hr`, {
      params: { symbols: JSON.stringify(symbols) },
    });
    const map: Record<string, string> = {};
    for (const item of resp.data) {
      map[item.symbol] = item;
    }
    return map;
  } catch {
    return {};
  }
}

export async function getAccountBalance(): Promise<number> {
  try {
    const ts = Date.now();
    const query = `timestamp=${ts}`;
    const signature = sign(query);
    const resp = await axios.get(`${BASE}/api/v3/account`, {
      params: { timestamp: ts, signature },
      headers: { "X-MBX-APIKEY": API_KEY },
    });
    const balances: Array<{ asset: string; free: string }> = resp.data.balances;
    const usdt = balances.find((b) => b.asset === "USDT");
    return usdt ? parseFloat(usdt.free) : 0;
  } catch {
    return 0;
  }
}
