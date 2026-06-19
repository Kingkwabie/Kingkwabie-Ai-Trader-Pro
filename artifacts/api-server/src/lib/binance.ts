import axios from "axios";
import crypto from "crypto";

const BASE = "https://api.binance.com";

const NETWORK_MAP: Record<string, string> = {
  TRC20: "TRX",
  ERC20: "ETH",
  BEP20: "BSC",
  SOL: "SOL",
  BTC: "BTC",
};

function apiKey(): string {
  return process.env["BINANCE_API_KEY"] ?? "";
}

function apiSecret(): string {
  return process.env["BINANCE_API_SECRET"] ?? "";
}

function sign(query: string): string {
  return crypto.createHmac("sha256", apiSecret()).update(query).digest("hex");
}

function buildSigned(fields: Record<string, string>): URLSearchParams {
  const params = new URLSearchParams({ ...fields, timestamp: Date.now().toString() });
  params.append("signature", sign(params.toString()));
  return params;
}

function headers() {
  return { "X-MBX-APIKEY": apiKey() };
}

export async function getBinancePrices(symbols: string[]): Promise<Record<string, string>> {
  try {
    const resp = await axios.get(`${BASE}/api/v3/ticker/24hr`, {
      params: { symbols: JSON.stringify(symbols) },
      timeout: 5000,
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
    const params = buildSigned({});
    const resp = await axios.get(`${BASE}/api/v3/account`, {
      params,
      headers: headers(),
      timeout: 8000,
    });
    const balances: Array<{ asset: string; free: string }> = resp.data.balances;
    const usdt = balances.find((b) => b.asset === "USDT");
    return usdt ? parseFloat(usdt.free) : 0;
  } catch {
    return 0;
  }
}

export interface DepositAddress {
  address: string;
  coin: string;
  tag?: string;
  network: string;
  qrData: string;
}

export async function getDepositAddress(coin: string, network: string): Promise<DepositAddress> {
  const binanceNetwork = NETWORK_MAP[network] ?? network;
  const params = buildSigned({ coin, network: binanceNetwork });

  const resp = await axios.get<{ address: string; coin: string; tag: string }>(
    `${BASE}/sapi/v1/capital/deposit/address`,
    { params: Object.fromEntries(params), headers: headers(), timeout: 8000 }
  );

  const { address, tag } = resp.data;
  const qrData = tag ? `${address}?tag=${tag}` : address;

  return { address, coin, tag: tag || undefined, network, qrData };
}

export interface OrderResult {
  orderId: number;
  symbol: string;
  side: string;
  status: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  fills?: Array<{ price: string; qty: string; commission: string; commissionAsset: string }>;
}

export async function placeMarketOrder(
  symbol: string,
  side: "BUY" | "SELL",
  quoteOrderQty: number
): Promise<OrderResult> {
  const params = buildSigned({
    symbol,
    side,
    type: "MARKET",
    quoteOrderQty: quoteOrderQty.toString(),
  });

  const resp = await axios.post<OrderResult>(
    `${BASE}/api/v3/order`,
    params.toString(),
    {
      headers: { ...headers(), "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 10000,
    }
  );
  return resp.data;
}
