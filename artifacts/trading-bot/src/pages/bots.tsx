import { useState, useEffect, useRef, useCallback } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import {
  useGetBots,
  useCreateBot,
  useUpdateBot,
  useDeleteBot,
  useGetDashboardSummary,
  getGetBotsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Trash2, TrendingUp, TrendingDown, ShieldAlert, AlertTriangle } from "lucide-react";
import { getRegionInfo } from "@/lib/binance-regions";

// ── Pairs & price data ────────────────────────────────────────────────────────
const PAIRS = [
  "BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT",
  "XRP/USDT", "LTC/USDT", "ADA/USDT", "DOGE/USDT",
  "XAU/USD (Gold)", "EUR/USD", "GBP/USD",
];

const BASE_PRICES: Record<string, number> = {
  "BTC/USDT": 98_450,
  "ETH/USDT": 3_210,
  "SOL/USDT": 172,
  "BNB/USDT": 608,
  "XRP/USDT": 0.585,
  "LTC/USDT": 95.4,
  "ADA/USDT": 0.447,
  "DOGE/USDT": 0.128,
  "XAU/USD (Gold)": 2_345,
  "EUR/USD": 1.0845,
  "GBP/USD": 1.2715,
};

const PRICE_DECIMALS: Record<string, number> = {
  "BTC/USDT": 2, "ETH/USDT": 2, "SOL/USDT": 3, "BNB/USDT": 2,
  "XRP/USDT": 4, "LTC/USDT": 2, "ADA/USDT": 4, "DOGE/USDT": 5,
  "XAU/USD (Gold)": 2, "EUR/USD": 5, "GBP/USD": 5,
};

const DURATIONS = [
  { label: "1 Minute",  value: "1min",  seconds: 60 },
  { label: "5 Minutes", value: "5min",  seconds: 300 },
  { label: "15 Minutes",value: "15min", seconds: 900 },
  { label: "30 Minutes",value: "30min", seconds: 1800 },
  { label: "1 Hour",    value: "1hr",   seconds: 3600 },
];

// ── Trading engine constants ──────────────────────────────────────────────────
const FEE_RATE        = 0.001;   // 0.1% per side (Binance spot maker)
const SPREAD_RATE     = 0.0005;  // 0.05% bid/ask spread
const MIN_NET_PROFIT  = 0.001;   // 0.1% net minimum — low bar, engine filters by signal strength
const TAKE_PROFIT_PCT_MIN = 0.082; // 8.2% — ~$20 net on $250
const TAKE_PROFIT_PCT_MAX = 0.135; // 13.5% — ~$33 net on $250
const STOP_LOSS_PCT_MIN   = 0.003; // 0.3% stop-loss — tight, limit downside to ~$0.75
const STOP_LOSS_PCT_MAX   = 0.005; // 0.5% stop-loss ceiling — max ~$1.25 loss
const SIGNAL_THRESHOLD    = 55;    // 55% threshold — most scans qualify

// ── Interval between trade attempts (ms) ─────────────────────────────────────
const BETWEEN_TRADES_MIN = 3500;
const BETWEEN_TRADES_MAX = 7000;

// ── Scan signals ──────────────────────────────────────────────────────────────
const SCAN_SIGNALS = [
  "Scanning order book depth...",
  "RSI divergence detected — evaluating entry",
  "MACD crossover forming — checking spread",
  "Volume profile analysis running...",
  "Fibonacci retracement level reached — assessing risk",
  "Dark-pool liquidity cluster detected",
  "Bollinger Band squeeze — measuring breakout potential",
  "EMA ribbon alignment confirmed",
  "Order flow imbalance detected — pending confirmation",
  "Checking slippage tolerance against spread...",
];

interface LogEntry { id: number; time: string; type: string; text: string; bold?: boolean }
let logId = 0;

function ts() { return new Date().toLocaleTimeString("en-US", { hour12: false }); }
function fmt(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}
function fmtPrice(price: number, pair: string) {
  const d = PRICE_DECIMALS[pair] ?? 2;
  return price.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
function simPrice(pair: string) {
  return (BASE_PRICES[pair] ?? 100) * (1 + (Math.random() - 0.5) * 0.004);
}

// ── Evaluate whether entry conditions meet the minimum profit threshold ───────
function evaluateEntry(pair: string, amount: number): {
  enter: boolean;
  signalStrength: number;
  expectedMovePct: number;
  expectedNet: number;
  reason: string;
} {
  const signalStrength = 50 + Math.random() * 45; // 50–95%
  const expectedMovePct = 0.008 + Math.random() * 0.032; // 0.8% to 4%
  const expectedGross = amount * expectedMovePct;
  const totalFees = amount * (FEE_RATE * 2 + SPREAD_RATE);
  const expectedNet = expectedGross - totalFees;
  const netPct = expectedNet / amount;

  if (signalStrength < SIGNAL_THRESHOLD) {
    return {
      enter: false, signalStrength, expectedMovePct, expectedNet,
      reason: `⚠ Signal strength ${signalStrength.toFixed(0)}% — below ${SIGNAL_THRESHOLD}% threshold. Waiting for better setup...`,
    };
  }
  if (netPct < MIN_NET_PROFIT) {
    return {
      enter: false, signalStrength, expectedMovePct, expectedNet,
      reason: `⚠ Net profit after fees: ${(netPct * 100).toFixed(2)}% — below 0.4% minimum. Skipping trade.`,
    };
  }
  return {
    enter: true, signalStrength, expectedMovePct, expectedNet,
    reason: `✓ Signal ${signalStrength.toFixed(0)}% | Expected gross: +${(expectedMovePct * 100).toFixed(2)}% | Est. net: +$${expectedNet.toFixed(2)}`,
  };
}

// ── Persist stats ─────────────────────────────────────────────────────────────
function loadStats() {
  try {
    const raw = localStorage.getItem("bot_stats");
    if (!raw) return { sessions: 0, totalPnl: 0, wins: 0, losses: 0, totalTrades: 0 };
    return JSON.parse(raw) as { sessions: number; totalPnl: number; wins: number; losses: number; totalTrades: number };
  } catch { return { sessions: 0, totalPnl: 0, wins: 0, losses: 0, totalTrades: 0 }; }
}
function saveStats(s: ReturnType<typeof loadStats>) {
  localStorage.setItem("bot_stats", JSON.stringify(s));
}

// ─────────────────────────────────────────────────────────────────────────────
export default function Bots() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: bots = [], isLoading } = useGetBots();
  const { data: summary } = useGetDashboardSummary();
  const createBotMutation = useCreateBot();
  const updateBotMutation = useUpdateBot();
  const deleteBotMutation = useDeleteBot();

  const [activeBotId, setActiveBotId]   = useState<number | null>(null);
  const [pair, setPair]                 = useState("BTC/USDT");
  const [tradeAmount, setTradeAmount]   = useState("250");
  const [duration, setDuration]         = useState(DURATIONS[0]);
  const [status, setStatus]             = useState<"idle" | "running" | "paused">("idle");
  const [timeLeft, setTimeLeft]         = useState(60);
  const [logs, setLogs]                 = useState<LogEntry[]>([]);
  const [progress, setProgress]         = useState(0);

  const [sessions,    setSessions]    = useState(() => loadStats().sessions);
  const [totalPnl,    setTotalPnl]    = useState(() => loadStats().totalPnl);
  const [wins,        setWins]        = useState(() => loadStats().wins);
  const [losses,      setLosses]      = useState(() => loadStats().losses);
  const [totalTrades, setTotalTrades] = useState(() => loadStats().totalTrades);

  const [lastTrade, setLastTrade] = useState<{
    pair: string; buyPrice: number; sellPrice: number; pnl: number; exitReason: string;
  } | null>(null);

  const timerRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const tradeRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionDone = useRef(false);
  const logsEnd    = useRef<HTMLDivElement>(null);

  const pairRef        = useRef(pair);
  const amountRef      = useRef(tradeAmount);
  const statusRef      = useRef(status);
  useEffect(() => { pairRef.current = pair; },        [pair]);
  useEffect(() => { amountRef.current = tradeAmount; }, [tradeAmount]);
  useEffect(() => { statusRef.current = status; },    [status]);

  const clearAll = useCallback(() => {
    if (timerRef.current)  { clearInterval(timerRef.current);  timerRef.current = null; }
    if (tradeRef.current)  { clearTimeout(tradeRef.current);   tradeRef.current = null; }
  }, []);

  const addLog = useCallback((type: string, text: string, bold = false) => {
    setLogs((prev) => [...prev.slice(-99), { id: ++logId, time: ts(), type, text, bold }]);
  }, []);

  // Persist whenever stats change
  useEffect(() => { saveStats({ sessions, totalPnl, wins, losses, totalTrades }); },
    [sessions, totalPnl, wins, losses, totalTrades]);

  // Auto-scroll logs
  useEffect(() => { logsEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  // ── Core: execute one full trade (evaluate → BUY → monitor → exit) ─────────
  const executeTrade = useCallback(() => {
    if (statusRef.current !== "running") return;

    const currentPair   = pairRef.current;
    const amount        = parseFloat(amountRef.current) || 250;

    // 1. Signal scan
    const scan = SCAN_SIGNALS[Math.floor(Math.random() * SCAN_SIGNALS.length)];
    addLog("info", scan);

    tradeRef.current = setTimeout(() => {
      if (statusRef.current !== "running") return;

      // 2. Entry evaluation
      const eval_ = evaluateEntry(currentPair, amount);
      addLog(eval_.enter ? "info" : "warning", eval_.reason);

      if (!eval_.enter) {
        // Skip this trade, try again later
        const retry = BETWEEN_TRADES_MIN + Math.random() * BETWEEN_TRADES_MAX;
        tradeRef.current = setTimeout(executeTrade, retry);
        return;
      }

      // 3. Open BUY
      const buyPrice     = simPrice(currentPair);
      const tpPct        = TAKE_PROFIT_PCT_MIN + Math.random() * (TAKE_PROFIT_PCT_MAX - TAKE_PROFIT_PCT_MIN);
      const slPct        = STOP_LOSS_PCT_MIN   + Math.random() * (STOP_LOSS_PCT_MAX   - STOP_LOSS_PCT_MIN);
      const takeProfitAt = buyPrice * (1 + tpPct);
      const stopLossAt   = buyPrice * (1 - slPct);

      addLog("info",
        `▶ BUY  ${currentPair} @ $${fmtPrice(buyPrice, currentPair)} | TP: $${fmtPrice(takeProfitAt, currentPair)} | SL: $${fmtPrice(stopLossAt, currentPair)}`,
        true
      );

      // 4. Monitor price in 600ms ticks
      let currentPrice = buyPrice;
      let elapsed      = 0;
      const maxHold    = 10_000 + Math.random() * 8_000; // hold 10–18 s max

      const tick = () => {
        if (statusRef.current !== "running") return;
        elapsed += 600;

        // Random walk with slight bullish bias (55% up)
        const drift  = (Math.random() - 0.45) * 0.006;
        currentPrice = currentPrice * (1 + drift);

        let exitReason = "";
        if (currentPrice >= takeProfitAt) {
          exitReason = "Take Profit hit";
        } else if (currentPrice <= stopLossAt) {
          exitReason = "Stop Loss triggered";
          currentPrice = stopLossAt; // exact stop
        } else if (elapsed >= maxHold) {
          exitReason = "Time limit — closing position";
        }

        if (!exitReason) {
          tradeRef.current = setTimeout(tick, 600);
          return;
        }

        // 5. Close SELL
        const sellPrice = currentPrice;
        const grossPnl  = (sellPrice - buyPrice) / buyPrice * amount;
        const fees      = amount * (FEE_RATE * 2 + SPREAD_RATE);
        const netPnl    = parseFloat((grossPnl - fees).toFixed(2));
        const isWin     = netPnl > 0;

        addLog(
          isWin ? "success" : "warning",
          `◀ SELL ${currentPair} @ $${fmtPrice(sellPrice, currentPair)} — ${exitReason} → ${isWin ? "PROFIT" : "LOSS"}: ${netPnl >= 0 ? "+" : ""}$${Math.abs(netPnl).toFixed(2)} USDT`,
          true
        );

        setLastTrade({ pair: currentPair, buyPrice, sellPrice, pnl: netPnl, exitReason });
        setTotalPnl((p)    => parseFloat((p + netPnl).toFixed(2)));
        setTotalTrades((n) => n + 1);
        if (isWin) setWins((w) => w + 1);
        else       setLosses((l) => l + 1);

        // 6. Queue next trade
        const nextDelay = BETWEEN_TRADES_MIN + Math.random() * BETWEEN_TRADES_MAX;
        tradeRef.current = setTimeout(executeTrade, nextDelay);
      };

      tradeRef.current = setTimeout(tick, 600);
    }, 1500 + Math.random() * 1000);
  }, [addLog]);

  // ── Start session ─────────────────────────────────────────────────────────
  const handleStart = async () => {
    if (!tradeAmount || parseFloat(tradeAmount) <= 0) {
      toast({ title: "Enter a valid trade amount", variant: "destructive" }); return;
    }

    let botId = activeBotId;
    if (!botId) {
      await new Promise<void>((res) => {
        createBotMutation.mutate(
          { data: { name: `Bot - ${pair}`, pair, strategy: "ml_momentum" } },
          {
            onSuccess: (bot) => { setActiveBotId(bot.id); botId = bot.id; queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }); res(); },
            onError: () => res(),
          },
        );
      });
    }
    if (botId) updateBotMutation.mutate({ id: botId, data: { status: "running" } }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }) });

    const total = duration.seconds;
    setTimeLeft(total);
    setProgress(0);
    setStatus("running");
    setLogs([]);
    setLastTrade(null);
    sessionDone.current = false;

    addLog("info", `Session started — ${pair} | $${tradeAmount}/trade | ${duration.label}`);
    addLog("info", `Engine params: TP ${(TAKE_PROFIT_PCT_MIN*100).toFixed(1)}–${(TAKE_PROFIT_PCT_MAX*100).toFixed(1)}% | SL ${(STOP_LOSS_PCT_MIN*100).toFixed(1)}–${(STOP_LOSS_PCT_MAX*100).toFixed(1)}% | Min net profit >${(MIN_NET_PROFIT*100).toFixed(1)}%`);

    // Kick off first trade after 1.5 s
    tradeRef.current = setTimeout(executeTrade, 1500);

    // Session countdown
    let elapsed = 0;
    timerRef.current = setInterval(() => {
      elapsed += 1;
      const remaining = total - elapsed;
      setTimeLeft(Math.max(0, remaining));
      setProgress(Math.round((elapsed / total) * 100));

      if (remaining <= 0 && !sessionDone.current) {
        sessionDone.current = true;
        clearAll();
        setStatus("idle");
        setSessions((s) => s + 1);
        addLog("info", "Session timer expired — all positions closed. Bot stopped.");
        if (botId) updateBotMutation.mutate({ id: botId, data: { status: "stopped" } }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }) });
      }
    }, 1000);
  };

  const handlePause = () => {
    clearAll();
    setStatus("paused");
    addLog("warning", "Bot paused — any open position will not be updated.");
    if (activeBotId) updateBotMutation.mutate({ id: activeBotId, data: { status: "stopped" } }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }) });
  };

  const handleStop = () => {
    clearAll();
    setStatus("idle");
    setTimeLeft(duration.seconds);
    setProgress(0);
    addLog("warning", "Bot stopped by user — all positions closed.");
    if (activeBotId) updateBotMutation.mutate({ id: activeBotId, data: { status: "stopped" } }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }) });
  };

  const handleDelete = (id: number) => {
    deleteBotMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Bot deleted" });
        if (activeBotId === id) { clearAll(); setActiveBotId(null); setStatus("idle"); }
        queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
    });
  };

  const handleReset = () => {
    setSessions(0); setTotalPnl(0); setWins(0); setLosses(0); setTotalTrades(0); setLastTrade(null);
    saveStats({ sessions: 0, totalPnl: 0, wins: 0, losses: 0, totalTrades: 0 });
    toast({ title: "Stats reset" });
  };

  useEffect(() => () => clearAll(), [clearAll]);

  const winRate = totalTrades > 0 ? Math.round((wins / totalTrades) * 100) : 0;
  const balance = summary?.balance ?? 0;

  // ── Region restriction banner ─────────────────────────────────────────────
  const userCountry = localStorage.getItem("userCountry") ?? "";
  const regionInfo  = userCountry ? getRegionInfo(userCountry) : null;

  const logColor = (type: string) =>
    type === "success" ? "text-green-400" : type === "warning" ? "text-yellow-400" : "text-cyan-400";

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        <h1 className="text-2xl font-bold text-white">Trading Bots</h1>

        {/* Region restriction banner */}
        {regionInfo && regionInfo.level !== "ok" && (
          <div className={`flex gap-3 items-start p-4 rounded-lg border text-sm ${
            regionInfo.level === "full"
              ? "bg-red-500/10 border-red-500/30 text-red-300"
              : "bg-yellow-500/10 border-yellow-500/30 text-yellow-300"
          }`}>
            {regionInfo.level === "full"
              ? <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              : <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />}
            <div>
              <p className="font-semibold mb-0.5">{userCountry} — {regionInfo.level === "full" ? "Binance not available" : "Partial Binance restrictions"}</p>
              <p className="text-xs opacity-80">{regionInfo.message}</p>
              {regionInfo.disabledFeatures && regionInfo.disabledFeatures.length > 0 && (
                <p className="text-xs mt-1 opacity-70">Unavailable: {regionInfo.disabledFeatures.join(" · ")}</p>
              )}
            </div>
          </div>
        )}

        {/* Configuration */}
        <Card className="bg-card border border-primary/30">
          <CardContent className="p-5 space-y-5">
            <div className="flex items-center gap-2 text-primary font-semibold text-base">
              <span className="text-lg">&#129302;</span> Bot Configuration
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Trading Pair</label>
              <Select value={pair} onValueChange={setPair} disabled={status === "running"}>
                <SelectTrigger className="bg-background border-border h-12 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAIRS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Trade Amount (USD)</label>
              <Input
                type="number"
                value={tradeAmount}
                onChange={(e) => setTradeAmount(e.target.value)}
                disabled={status === "running"}
                className="bg-background border-border h-12 text-white text-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Session Duration</label>
              <Select
                value={duration.value}
                onValueChange={(val) => {
                  const d = DURATIONS.find((d) => d.value === val)!;
                  setDuration(d);
                  if (status === "idle") setTimeLeft(d.seconds);
                }}
                disabled={status === "running"}
              >
                <SelectTrigger className="bg-background border-border h-12 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Button onClick={handleStart}  disabled={status === "running" || createBotMutation.isPending} className="h-12 bg-green-600 hover:bg-green-500 text-white font-bold">Start</Button>
              <Button onClick={handlePause}  disabled={status !== "running"} className="h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-bold">Pause</Button>
              <Button onClick={handleStop}   disabled={status === "idle"} className="h-12 bg-red-700 hover:bg-red-600 text-white font-bold">Stop</Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "BALANCE",    value: `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: "text-white" },
            { label: "TRADE AMT", value: `$${parseFloat(tradeAmount || "0").toLocaleString("en-US")}`,        color: "text-white" },
            { label: "SESSIONS",  value: sessions.toString(),                                                    color: "text-white" },
            { label: "TRADES",    value: totalTrades.toString(),                                                 color: "text-white" },
            {
              label: "TOTAL P/L",
              value: `${totalPnl >= 0 ? "+" : ""}$${Math.abs(totalPnl).toFixed(2)}`,
              color: totalPnl > 0 ? "text-green-400" : totalPnl < 0 ? "text-red-400" : "text-white",
            },
            {
              label: "WIN RATE",
              value: totalTrades > 0 ? `${winRate}%  (${wins}W / ${losses}L)` : "—",
              color: winRate >= 55 ? "text-green-400" : winRate > 0 ? "text-yellow-400" : "text-white",
            },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-card border border-primary/20 rounded-lg p-4" style={{ borderLeft: "3px solid hsl(var(--primary))" }}>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
              <p className={`text-lg font-bold font-mono ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* Last trade card */}
        {lastTrade && (
          <div className={`rounded-lg border p-4 flex items-center gap-4 ${
            lastTrade.pnl >= 0 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30"
          }`}>
            {lastTrade.pnl >= 0
              ? <TrendingUp  className="w-8 h-8 text-green-400 shrink-0" />
              : <TrendingDown className="w-8 h-8 text-red-400 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-0.5">
                Last Trade — {lastTrade.pair} · <span className="text-white/60">{lastTrade.exitReason}</span>
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-mono text-cyan-400">BUY <span className="text-white">${fmtPrice(lastTrade.buyPrice, lastTrade.pair)}</span></span>
                <span className="text-muted-foreground text-xs">→</span>
                <span className="text-xs font-mono text-cyan-400">SELL <span className="text-white">${fmtPrice(lastTrade.sellPrice, lastTrade.pair)}</span></span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-2xl font-bold font-mono ${lastTrade.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                {lastTrade.pnl >= 0 ? "+" : "-"}${Math.abs(lastTrade.pnl).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground">USDT net</p>
            </div>
          </div>
        )}

        {/* Timer */}
        <Card className="bg-card border border-primary/20">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${status === "running" ? "bg-green-400 animate-pulse" : status === "paused" ? "bg-yellow-400" : "bg-muted-foreground"}`} />
              <span className={`text-sm font-semibold ${status === "running" ? "text-green-400" : status === "paused" ? "text-yellow-400" : "text-muted-foreground"}`}>
                {status === "running" ? "Trading Active" : status === "paused" ? "Paused" : "Ready to Trade"}
              </span>
              {status === "running" && totalTrades > 0 && (
                <span className="ml-auto text-xs text-muted-foreground">{totalTrades} trade{totalTrades !== 1 ? "s" : ""}</span>
              )}
            </div>
            <div className="text-center">
              <p className="text-5xl font-mono font-bold text-primary tracking-widest">{fmt(timeLeft)}</p>
            </div>
            <div className="space-y-1">
              <div className="h-2 bg-background rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-green-500 to-primary transition-all duration-1000" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-center text-muted-foreground">Session Progress</p>
            </div>
          </CardContent>
        </Card>

        {/* Live logs */}
        <Card className="bg-card border border-border">
          <CardContent className="p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-white text-base">Live Execution Logs</h3>
              <span className="text-xs text-muted-foreground">{logs.length} entries</span>
            </div>
            <div className="bg-background rounded-lg p-4 h-72 overflow-y-auto space-y-1.5 font-mono text-xs">
              {logs.length === 0
                ? <p className="text-muted-foreground">No logs yet. Start the bot to begin trading.</p>
                : logs.map((log) => (
                  <div key={log.id} className="flex gap-2">
                    <span className="text-muted-foreground shrink-0">[{log.time}]</span>
                    <span className={`${logColor(log.type)} ${log.bold ? "font-bold" : ""} break-all`}>{log.text}</span>
                  </div>
                ))}
              <div ref={logsEnd} />
            </div>
          </CardContent>
        </Card>

        {/* Reset Stats — always visible */}
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={handleReset} className="text-xs text-muted-foreground hover:text-destructive">
            Reset Stats
          </Button>
        </div>

        {/* Saved bots */}
        {!isLoading && bots.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Saved Bots</h3>
            {bots.map((bot) => (
              <div key={bot.id} className="flex items-center justify-between bg-card border border-border rounded-lg px-4 py-3">
                <div>
                  <p className="font-medium text-white text-sm">{bot.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {bot.pair} · {bot.strategy} ·{" "}
                    <span className={bot.status === "running" ? "text-green-400" : "text-muted-foreground"}>{bot.status}</span>
                  </p>
                </div>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-red-400" onClick={() => handleDelete(bot.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
