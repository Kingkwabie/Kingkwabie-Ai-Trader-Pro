/**
 * Binance TESTNET integration — completely separate from the live Binance module.
 *
 * Spot Testnet:    https://testnet.binance.vision
 * Futures Testnet: https://testnet.binancefuture.com
 *
 * This file must NEVER import from or modify binance.ts.
 * All testnet data is isolated here and must never reach live trading code.
 */

import axios from "axios";
import crypto from "crypto";

// ── Testnet base URLs ─────────────────────────────────────────────────────────
export const TESTNET_SPOT_BASE    = "https://testnet.binance.vision";
export const TESTNET_FUTURES_BASE = "https://testnet.binancefuture.com";

// ── Signing helpers (identical algorithm to live, isolated copy) ──────────────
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

// ── Spot Testnet: account balance ─────────────────────────────────────────────
export async function getTestnetSpotBalance(apiKey: string, apiSecret: string): Promise<number> {
  const params = buildSigned({}, apiSecret);
  const resp = await axios.get(`${TESTNET_SPOT_BASE}/api/v3/account`, {
    params: Object.fromEntries(params),
    headers: authHeaders(apiKey),
    timeout: 10_000,
  });
  const balances: Array<{ asset: string; free: string }> = resp.data.balances;
  const usdt = balances.find((b) => b.asset === "USDT");
  return usdt ? parseFloat(usdt.free) : 0;
}

// ── Spot Testnet: test connection ─────────────────────────────────────────────
export interface TestnetTestResult {
  ok: boolean;
  error?: string;
  usdtBalance?: number;
  /** Futures testnet USDT balance, if checked */
  futuresUsdtBalance?: number;
}

export async function testTestnetConnection(
  apiKey: string,
  apiSecret: string
): Promise<TestnetTestResult> {
  // 1. Check spot testnet
  try {
    const params = buildSigned({}, apiSecret);
    const resp = await axios.get(`${TESTNET_SPOT_BASE}/api/v3/account`, {
      params: Object.fromEntries(params),
      headers: authHeaders(apiKey),
      timeout: 10_000,
    });
    const balances: Array<{ asset: string; free: string }> = resp.data.balances;
    const usdt = balances.find((b) => b.asset === "USDT");
    const usdtBalance = usdt ? parseFloat(usdt.free) : 0;

    // 2. Optionally check futures testnet (non-fatal)
    let futuresUsdtBalance: number | undefined;
    try {
      const fParams = buildSigned({ recvWindow: "5000" }, apiSecret);
      const fResp = await axios.get(`${TESTNET_FUTURES_BASE}/fapi/v2/balance`, {
        params: Object.fromEntries(fParams),
        headers: authHeaders(apiKey),
        timeout: 8_000,
      });
      const fBalances: Array<{ asset: string; balance: string }> = fResp.data;
      const fUsdt = fBalances.find((b) => b.asset === "USDT");
      futuresUsdtBalance = fUsdt ? parseFloat(fUsdt.balance) : 0;
    } catch {
      // Futures testnet may use different keys — not fatal
    }

    return { ok: true, usdtBalance, futuresUsdtBalance };
  } catch (err: any) {
    const status = err?.response?.status;
    const msg: string = err?.response?.data?.msg ?? "";

    if (status === 401 || msg.includes("Invalid API-key") || msg.includes("Signature")) {
      return { ok: false, error: "Invalid Testnet API key or secret. Get keys at testnet.binance.vision." };
    }
    if (status === 403 || msg.includes("IP")) {
      return { ok: false, error: "IP not whitelisted on Testnet. Set IP restriction to Unrestricted in the Testnet API settings." };
    }
    return {
      ok: false,
      error: msg || "Could not connect to Binance Testnet. Verify your Testnet API keys.",
    };
  }
}

// ── Spot Testnet: place market order ─────────────────────────────────────────
export interface TestnetOrderResult {
  orderId: number;
  symbol: string;
  side: string;
  status: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  fills?: Array<{ price: string; qty: string; commission: string; commissionAsset: string }>;
}

export async function placeTestnetMarketOrder(
  symbol: string,
  side: "BUY" | "SELL",
  quoteOrderQty: number,
  apiKey: string,
  apiSecret: string
): Promise<TestnetOrderResult> {
  const params = buildSigned(
    { symbol, side, type: "MARKET", quoteOrderQty: quoteOrderQty.toString() },
    apiSecret
  );

  const resp = await axios.post<TestnetOrderResult>(
    `${TESTNET_SPOT_BASE}/api/v3/order`,
    params.toString(),
    {
      headers: { ...authHeaders(apiKey), "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 10_000,
    }
  );
  return resp.data;
}

// ── Spot Testnet: 24hr ticker prices (public, no auth needed) ─────────────────
export async function getTestnetPrices(symbols: string[]): Promise<Record<string, unknown>> {
  try {
    const resp = await axios.get(`${TESTNET_SPOT_BASE}/api/v3/ticker/24hr`, {
      params: { symbols: JSON.stringify(symbols) },
      timeout: 8_000,
    });
    const map: Record<string, unknown> = {};
    for (const item of resp.data) map[item.symbol] = item;
    return map;
  } catch {
    return {};
  }
}

// ── Futures Testnet: account balance ─────────────────────────────────────────
export async function getTestnetFuturesBalance(
  apiKey: string,
  apiSecret: string
): Promise<number> {
  const params = buildSigned({ recvWindow: "5000" }, apiSecret);
  const resp = await axios.get(`${TESTNET_FUTURES_BASE}/fapi/v2/balance`, {
    params: Object.fromEntries(params),
    headers: authHeaders(apiKey),
    timeout: 10_000,
  });
  const balances: Array<{ asset: string; balance: string }> = resp.data;
  const usdt = balances.find((b) => b.asset === "USDT");
  return usdt ? parseFloat(usdt.balance) : 0;
}

// ── Futures Testnet: open positions ──────────────────────────────────────────
export async function getTestnetFuturesPositions(
  apiKey: string,
  apiSecret: string
): Promise<Array<{ symbol: string; positionAmt: string; entryPrice: string; unrealizedProfit: string }>> {
  const params = buildSigned({}, apiSecret);
  const resp = await axios.get(`${TESTNET_FUTURES_BASE}/fapi/v2/positionRisk`, {
    params: Object.fromEntries(params),
    headers: authHeaders(apiKey),
    timeout: 10_000,
  });
  return (resp.data as any[]).filter((p) => parseFloat(p.positionAmt) !== 0);
}
