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

function sign(query: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(query).digest("hex");
}

function buildSigned(fields: Record<string, string>, secret: string): URLSearchParams {
  const params = new URLSearchParams({ ...fields, timestamp: Date.now().toString() });
  params.append("signature", sign(params.toString(), secret));
  return params;
}

function authHeaders(apiKey: string) {
  return { "X-MBX-APIKEY": apiKey };
}

function platformKey(): string { return process.env["BINANCE_API_KEY"] ?? ""; }
function platformSecret(): string { return process.env["BINANCE_API_SECRET"] ?? ""; }

export async function getBinancePrices(symbols: string[]): Promise<Record<string, unknown>> {
  try {
    const resp = await axios.get(`${BASE}/api/v3/ticker/24hr`, {
      params: { symbols: JSON.stringify(symbols) },
      timeout: 5000,
    });
    const map: Record<string, unknown> = {};
    for (const item of resp.data) map[item.symbol] = item;
    return map;
  } catch {
    return {};
  }
}

export async function getAccountBalance(apiKey?: string | null, apiSecret?: string | null): Promise<number> {
  const key = apiKey ?? platformKey();
  const secret = apiSecret ?? platformSecret();
  try {
    const params = buildSigned({}, secret);
    const resp = await axios.get(`${BASE}/api/v3/account`, {
      params: Object.fromEntries(params),
      headers: authHeaders(key),
      timeout: 8000,
    });
    const balances: Array<{ asset: string; free: string }> = resp.data.balances;
    const usdt = balances.find((b) => b.asset === "USDT");
    return usdt ? parseFloat(usdt.free) : 0;
  } catch {
    return 0;
  }
}

export interface TestResult {
  ok: boolean;
  error?: string;
  usdtBalance?: number;
}

export async function testBinanceConnection(apiKey: string, apiSecret: string): Promise<TestResult> {
  try {
    const params = buildSigned({}, apiSecret);
    const resp = await axios.get(`${BASE}/api/v3/account`, {
      params: Object.fromEntries(params),
      headers: authHeaders(apiKey),
      timeout: 10000,
    });
    const balances: Array<{ asset: string; free: string }> = resp.data.balances;
    const usdt = balances.find((b) => b.asset === "USDT");
    return { ok: true, usdtBalance: usdt ? parseFloat(usdt.free) : 0 };
  } catch (err: any) {
    const status = err?.response?.status;
    const msg = err?.response?.data?.msg;

    if (status === 451) {
      return { ok: false, error: "Binance is geo-restricted on this server. Keys saved — trading will work when deployed." };
    }
    if (status === 401 || msg?.includes("Invalid API-key")) {
      return { ok: false, error: "Invalid API key or secret. Please double-check and try again." };
    }
    if (status === 403 || msg?.includes("IP")) {
      return { ok: false, error: "IP not whitelisted. In your Binance API settings, allow unrestricted IP access or whitelist this server's IP." };
    }
    return { ok: false, error: msg ?? "Could not connect to Binance. Check your keys and try again." };
  }
}

export interface DepositAddress {
  address: string;
  coin: string;
  tag?: string;
  network: string;
  qrData: string;
}

export async function getDepositAddress(coin: string, network: string, apiKey?: string | null, apiSecret?: string | null): Promise<DepositAddress> {
  const key = apiKey ?? platformKey();
  const secret = apiSecret ?? platformSecret();
  const binanceNetwork = NETWORK_MAP[network] ?? network;
  const params = buildSigned({ coin, network: binanceNetwork }, secret);

  const resp = await axios.get<{ address: string; coin: string; tag: string }>(
    `${BASE}/sapi/v1/capital/deposit/address`,
    { params: Object.fromEntries(params), headers: authHeaders(key), timeout: 8000 }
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
  quoteOrderQty: number,
  apiKey?: string | null,
  apiSecret?: string | null
): Promise<OrderResult> {
  const key = apiKey ?? platformKey();
  const secret = apiSecret ?? platformSecret();
  const params = buildSigned({ symbol, side, type: "MARKET", quoteOrderQty: quoteOrderQty.toString() }, secret);

  const resp = await axios.post<OrderResult>(
    `${BASE}/api/v3/order`,
    params.toString(),
    { headers: { ...authHeaders(key), "Content-Type": "application/x-www-form-urlencoded" }, timeout: 10000 }
  );
  return resp.data;
}
