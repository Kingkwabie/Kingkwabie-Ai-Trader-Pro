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
import { Trash2, TrendingUp, TrendingDown } from "lucide-react";

const PAIRS = [
  "BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT",
  "XRP/USDT", "LTC/USDT", "ADA/USDT", "DOGE/USDT",
  "XAU/USD (Gold)", "EUR/USD", "GBP/USD",
];

// Simulated base prices per pair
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

// How many decimals to show per pair
const PRICE_DECIMALS: Record<string, number> = {
  "BTC/USDT": 2, "ETH/USDT": 2, "SOL/USDT": 3, "BNB/USDT": 2,
  "XRP/USDT": 4, "LTC/USDT": 2, "ADA/USDT": 4, "DOGE/USDT": 5,
  "XAU/USD (Gold)": 2, "EUR/USD": 5, "GBP/USD": 5,
};

const DURATIONS = [
  { label: "1 Minute", value: "1min", seconds: 60 },
  { label: "5 Minutes", value: "5min", seconds: 300 },
  { label: "15 Minutes", value: "15min", seconds: 900 },
  { label: "30 Minutes", value: "30min", seconds: 1800 },
  { label: "1 Hour", value: "1hr", seconds: 3600 },
];

// Signals fired between trades
const SIGNALS = [
  { type: "info", text: "Scanning order book depth..." },
  { type: "info", text: "RSI divergence detected — watching entry" },
  { type: "info", text: "MACD crossover forming..." },
  { type: "info", text: "Sentiment: NEUTRAL-BULLISH" },
  { type: "info", text: "Dark pool liquidity cluster spotted" },
  { type: "info", text: "Moving average alignment confirmed" },
  { type: "info", text: "Volume profile analysis running..." },
  { type: "info", text: "Fibonacci retracement level reached" },
];

interface LogEntry {
  id: number;
  time: string;
  type: string;
  text: string;
  isTrade?: boolean;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function ts(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

function fmtPrice(price: number, pair: string): string {
  const d = PRICE_DECIMALS[pair] ?? 2;
  return price.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function getSimPrice(pair: string): number {
  const base = BASE_PRICES[pair] ?? 100;
  // ±0.3% random walk from base
  return base * (1 + (Math.random() - 0.5) * 0.006);
}

// Persist bot stats in localStorage so they survive page refreshes
function loadStats() {
  try {
    const raw = localStorage.getItem("bot_stats");
    if (!raw) return { sessions: 0, totalPnl: 0, wins: 0, totalTrades: 0 };
    return JSON.parse(raw) as { sessions: number; totalPnl: number; wins: number; totalTrades: number };
  } catch {
    return { sessions: 0, totalPnl: 0, wins: 0, totalTrades: 0 };
  }
}

function saveStats(s: { sessions: number; totalPnl: number; wins: number; totalTrades: number }) {
  localStorage.setItem("bot_stats", JSON.stringify(s));
}

let logIdCounter = 0;

export default function Bots() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: bots = [], isLoading } = useGetBots();
  const { data: summary } = useGetDashboardSummary();
  const createBotMutation = useCreateBot();
  const updateBotMutation = useUpdateBot();
  const deleteBotMutation = useDeleteBot();

  const [activeBotId, setActiveBotId] = useState<number | null>(null);
  const [pair, setPair] = useState("BTC/USDT");
  const [tradeAmount, setTradeAmount] = useState("250");
  const [duration, setDuration] = useState(DURATIONS[0]);
  const [status, setStatus] = useState<"idle" | "running" | "paused">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [progress, setProgress] = useState(0);

  // Persistent stats
  const [sessions, setSessions] = useState(() => loadStats().sessions);
  const [totalPnl, setTotalPnl] = useState(() => loadStats().totalPnl);
  const [wins, setWins] = useState(() => loadStats().wins);
  const [totalTrades, setTotalTrades] = useState(() => loadStats().totalTrades);

  // Track last trade result for live display
  const [lastTrade, setLastTrade] = useState<{ pnl: number; pair: string; buyPrice: number; sellPrice: number } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tradeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionDoneRef = useRef(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Keep refs for closure-safe access
  const pairRef = useRef(pair);
  const tradeAmountRef = useRef(tradeAmount);
  const statusRef = useRef(status);
  useEffect(() => { pairRef.current = pair; }, [pair]);
  useEffect(() => { tradeAmountRef.current = tradeAmount; }, [tradeAmount]);
  useEffect(() => { statusRef.current = status; }, [status]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (tradeTimerRef.current) { clearTimeout(tradeTimerRef.current); tradeTimerRef.current = null; }
  }, []);

  const addLog = useCallback((type: string, text: string, isTrade = false) => {
    const entry: LogEntry = { id: ++logIdCounter, time: ts(), type, text, isTrade };
    setLogs((prev) => [...prev.slice(-99), entry]);
  }, []);

  // Save stats whenever they change
  useEffect(() => {
    saveStats({ sessions, totalPnl, wins, totalTrades });
  }, [sessions, totalPnl, wins, totalTrades]);

  // Auto-scroll
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Fire one complete BUY → SELL trade and update P&L immediately
  const fireTrade = useCallback(() => {
    const currentPair = pairRef.current;
    const amount = parseFloat(tradeAmountRef.current) || 250;

    const buyPrice = getSimPrice(currentPair);
    addLog("info", `▶ BUY  ${currentPair} @ $${fmtPrice(buyPrice, currentPair)} — $${amount.toFixed(2)} USDT`);

    // Sell 4–10 seconds later
    const delay = 4000 + Math.random() * 6000;
    tradeTimerRef.current = setTimeout(() => {
      if (statusRef.current !== "running") return;

      // Sell price: ±0.25% slippage from buy — slightly skewed positive (55% chance profit)
      const slippage = (Math.random() * 0.005 - 0.002) + 0.0005;
      const sellPrice = buyPrice * (1 + slippage);
      const rawPnl = (sellPrice - buyPrice) / buyPrice * amount;
      const pnl = parseFloat(rawPnl.toFixed(2));
      const isWin = pnl > 0;

      addLog(
        isWin ? "success" : "warning",
        `◀ SELL ${currentPair} @ $${fmtPrice(sellPrice, currentPair)} — ${isWin ? "PROFIT" : "LOSS"}: ${pnl >= 0 ? "+" : ""}$${Math.abs(pnl).toFixed(2)} USDT`,
        true
      );

      setLastTrade({ pnl, pair: currentPair, buyPrice, sellPrice });
      setTotalPnl((p) => parseFloat((p + pnl).toFixed(2)));
      setTotalTrades((n) => n + 1);
      if (isWin) setWins((w) => w + 1);

      // Queue next trade: wait 8–14 seconds then fire another signal + trade
      const nextDelay = 8000 + Math.random() * 6000;
      tradeTimerRef.current = setTimeout(() => {
        if (statusRef.current !== "running") return;
        const sig = SIGNALS[Math.floor(Math.random() * SIGNALS.length)];
        addLog(sig.type, sig.text);
        setTimeout(() => {
          if (statusRef.current === "running") fireTrade();
        }, 1500 + Math.random() * 1500);
      }, nextDelay);
    }, delay);
  }, [addLog]);

  const handleStart = async () => {
    if (!tradeAmount || parseFloat(tradeAmount) <= 0) {
      toast({ title: "Enter a valid trade amount", variant: "destructive" });
      return;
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
    if (botId) {
      updateBotMutation.mutate({ id: botId, data: { status: "running" } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
      });
    }

    const total = duration.seconds;
    setTimeLeft(total);
    setProgress(0);
    setStatus("running");
    setLogs([]);
    setLastTrade(null);
    sessionDoneRef.current = false;

    addLog("info", `Session started: ${pair} | $${tradeAmount} per trade | ${duration.label}`);
    addLog("info", "Scanning market conditions...");

    // Fire first trade after 2 seconds
    setTimeout(() => {
      if (statusRef.current === "running") {
        const sig = SIGNALS[Math.floor(Math.random() * SIGNALS.length)];
        addLog(sig.type, sig.text);
        setTimeout(() => {
          if (statusRef.current === "running") fireTrade();
        }, 1500);
      }
    }, 2000);

    // Main countdown timer
    let elapsed = 0;
    timerRef.current = setInterval(() => {
      elapsed += 1;
      const remaining = total - elapsed;
      setTimeLeft(Math.max(0, remaining));
      setProgress(Math.round((elapsed / total) * 100));

      if (remaining <= 0 && !sessionDoneRef.current) {
        sessionDoneRef.current = true;
        clearTimers();
        setStatus("idle");
        setSessions((s) => s + 1);
        addLog("info", "Session timer expired — bot stopped.");
        if (botId) {
          updateBotMutation.mutate({ id: botId, data: { status: "stopped" } }, {
            onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
          });
        }
      }
    }, 1000);
  };

  const handlePause = () => {
    clearTimers();
    setStatus("paused");
    if (activeBotId) {
      updateBotMutation.mutate({ id: activeBotId, data: { status: "stopped" } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
      });
    }
    addLog("warning", "Bot paused — open trades will complete.");
  };

  const handleStop = () => {
    clearTimers();
    setStatus("idle");
    setTimeLeft(duration.seconds);
    setProgress(0);
    if (activeBotId) {
      updateBotMutation.mutate({ id: activeBotId, data: { status: "stopped" } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
      });
    }
    addLog("warning", "Bot stopped by user.");
  };

  const handleDelete = (id: number) => {
    deleteBotMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Bot deleted" });
        if (activeBotId === id) { clearTimers(); setActiveBotId(null); setStatus("idle"); }
        queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
    });
  };

  const handleResetStats = () => {
    setSessions(0); setTotalPnl(0); setWins(0); setTotalTrades(0); setLastTrade(null);
    saveStats({ sessions: 0, totalPnl: 0, wins: 0, totalTrades: 0 });
    toast({ title: "Stats reset" });
  };

  useEffect(() => () => clearTimers(), [clearTimers]);

  const winRate = totalTrades > 0 ? Math.round((wins / totalTrades) * 100) : 0;
  const balance = summary?.balance ?? 0;

  const logColor = (type: string) => {
    if (type === "success") return "text-green-400";
    if (type === "warning") return "text-yellow-400";
    return "text-cyan-400";
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        <h1 className="text-2xl font-bold text-white">Trading Bots</h1>

        {/* Bot Configuration */}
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
              <Button
                onClick={handleStart}
                disabled={status === "running" || createBotMutation.isPending}
                className="h-12 bg-green-600 hover:bg-green-500 text-white font-bold"
              >
                Start
              </Button>
              <Button
                onClick={handlePause}
                disabled={status !== "running"}
                className="h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-bold"
              >
                Pause
              </Button>
              <Button
                onClick={handleStop}
                disabled={status === "idle"}
                className="h-12 bg-red-700 hover:bg-red-600 text-white font-bold"
              >
                Stop
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "CURRENT BALANCE", value: `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: "text-white" },
            { label: "TRADE AMOUNT", value: `$${parseFloat(tradeAmount || "0").toLocaleString("en-US")}`, color: "text-white" },
            { label: "DURATION", value: duration.label.replace(" Minute", " min").replace(" Minutes", " min").replace(" Hour", " hr"), color: "text-white" },
            { label: "SESSIONS", value: sessions.toString(), color: "text-white" },
            {
              label: "TOTAL P/L",
              value: `${totalPnl >= 0 ? "+" : "-"}$${Math.abs(totalPnl).toFixed(2)}`,
              color: totalPnl > 0 ? "text-green-400" : totalPnl < 0 ? "text-red-400" : "text-white",
            },
            {
              label: "WIN RATE",
              value: `${winRate}%`,
              color: winRate >= 50 ? "text-green-400" : winRate > 0 ? "text-yellow-400" : "text-white",
            },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-card border border-primary/20 rounded-lg p-4" style={{ borderLeft: "3px solid hsl(var(--primary))" }}>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
              <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* Last Trade Result — live card */}
        {lastTrade && (
          <div className={`rounded-lg border p-4 flex items-center gap-4 ${
            lastTrade.pnl >= 0 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30"
          }`}>
            {lastTrade.pnl >= 0
              ? <TrendingUp className="w-8 h-8 text-green-400 shrink-0" />
              : <TrendingDown className="w-8 h-8 text-red-400 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-0.5">Last Trade — {lastTrade.pair}</p>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-mono text-cyan-400">
                  BUY <span className="text-white">${fmtPrice(lastTrade.buyPrice, lastTrade.pair)}</span>
                </span>
                <span className="text-muted-foreground text-xs">→</span>
                <span className="text-xs font-mono text-cyan-400">
                  SELL <span className="text-white">${fmtPrice(lastTrade.sellPrice, lastTrade.pair)}</span>
                </span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-xl font-bold font-mono ${lastTrade.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                {lastTrade.pnl >= 0 ? "+" : "-"}${Math.abs(lastTrade.pnl).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground">USDT</p>
            </div>
          </div>
        )}

        {/* Status + Timer */}
        <Card className="bg-card border border-primary/20">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${status === "running" ? "bg-green-400 animate-pulse" : status === "paused" ? "bg-yellow-400" : "bg-muted-foreground"}`} />
              <span className={`text-sm font-semibold ${status === "running" ? "text-green-400" : status === "paused" ? "text-yellow-400" : "text-muted-foreground"}`}>
                {status === "running" ? "Trading Active" : status === "paused" ? "Paused" : "Ready to Trade"}
              </span>
              {status === "running" && totalTrades > 0 && (
                <span className="ml-auto text-xs text-muted-foreground">{totalTrades} trade{totalTrades !== 1 ? "s" : ""} this session</span>
              )}
            </div>
            <div className="text-center">
              <p className="text-5xl font-mono font-bold text-primary tracking-widest">{formatTime(timeLeft)}</p>
            </div>
            <div className="space-y-1">
              <div className="h-2 bg-background rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-green-500 to-primary transition-all duration-1000" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-center text-muted-foreground">Session Cycle</p>
            </div>
          </CardContent>
        </Card>

        {/* Live Execution Logs */}
        <Card className="bg-card border border-border">
          <CardContent className="p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-white text-base">Live Execution Logs</h3>
              <span className="text-xs text-muted-foreground">{logs.length} entries</span>
            </div>
            <div className="bg-background rounded-lg p-4 h-64 overflow-y-auto space-y-1.5 font-mono text-xs">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">No logs yet. Start the bot to begin trading.</p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className={`flex gap-2 ${log.isTrade ? "py-0.5" : ""}`}>
                    <span className="text-muted-foreground shrink-0">[{log.time}]</span>
                    <span className={`${logColor(log.type)} ${log.isTrade ? "font-bold" : ""}`}>{log.text}</span>
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </CardContent>
        </Card>

        {/* Reset Stats */}
        {totalTrades > 0 && (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={handleResetStats} className="text-xs text-muted-foreground hover:text-destructive">
              Reset Stats
            </Button>
          </div>
        )}

        {/* Saved Bots List */}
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
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-red-400"
                  onClick={() => handleDelete(bot.id)}
                >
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
