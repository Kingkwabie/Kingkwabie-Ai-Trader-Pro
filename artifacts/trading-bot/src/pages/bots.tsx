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
import { Trash2 } from "lucide-react";

const PAIRS = [
  "BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT",
  "XRP/USDT", "LTC/USDT", "ADA/USDT", "DOGE/USDT",
  "XAU/USD (Gold)", "EUR/USD", "GBP/USD",
];

const DURATIONS = [
  { label: "1 Minute", value: "1min", seconds: 60 },
  { label: "5 Minutes", value: "5min", seconds: 300 },
  { label: "15 Minutes", value: "15min", seconds: 900 },
  { label: "30 Minutes", value: "30min", seconds: 1800 },
  { label: "1 Hour", value: "1hr", seconds: 3600 },
];

const LOG_MESSAGES = [
  { type: "info", text: "Sentiment: NEUTRAL-BULLISH" },
  { type: "success", text: "Dark pool liquidity detected" },
  { type: "warning", text: "SELL signal - Bearish divergence detected" },
  { type: "info", text: "Price cleared resistance zone" },
  { type: "success", text: "BUY signal - RSI oversold confirmed" },
  { type: "warning", text: "Volume spike detected - monitoring" },
  { type: "success", text: "Trade executed: LONG @ market price" },
  { type: "info", text: "Moving average crossover detected" },
  { type: "warning", text: "Drawdown limit approaching - pausing" },
  { type: "success", text: "Profit target reached - closing position" },
];

interface LogEntry {
  time: string;
  type: string;
  text: string;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function now(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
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

export default function Bots() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: bots = [], isLoading } = useGetBots();
  const { data: summary } = useGetDashboardSummary();
  const createBotMutation = useCreateBot();
  const updateBotMutation = useUpdateBot();
  const deleteBotMutation = useDeleteBot();

  // Active bot session state
  const [activeBotId, setActiveBotId] = useState<number | null>(null);
  const [pair, setPair] = useState("BTC/USDT");
  const [tradeAmount, setTradeAmount] = useState("250");
  const [duration, setDuration] = useState(DURATIONS[0]);
  const [status, setStatus] = useState<"idle" | "running" | "paused">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [progress, setProgress] = useState(0);

  // Persistent stats loaded from localStorage
  const [sessions, setSessions] = useState(() => loadStats().sessions);
  const [totalPnl, setTotalPnl] = useState(() => loadStats().totalPnl);
  const [wins, setWins] = useState(() => loadStats().wins);
  const [totalTrades, setTotalTrades] = useState(() => loadStats().totalTrades);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);
  // Use a ref for session completion so the interval closure doesn't go stale
  const sessionCompleteRef = useRef(false);
  const tradeAmountRef = useRef(tradeAmount);
  useEffect(() => { tradeAmountRef.current = tradeAmount; }, [tradeAmount]);

  const clearTimers = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (logRef.current) { clearInterval(logRef.current); logRef.current = null; }
  };

  const addLog = useCallback((type: string, text: string) => {
    setLogs((prev) => [...prev.slice(-49), { time: now(), type, text }]);
  }, []);

  // Save stats to localStorage whenever they change
  useEffect(() => {
    saveStats({ sessions, totalPnl, wins, totalTrades });
  }, [sessions, totalPnl, wins, totalTrades]);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Session completion handler — runs outside setTimeLeft to avoid stale closure bugs
  const handleSessionComplete = useCallback(() => {
    const amount = parseFloat(tradeAmountRef.current) || 250;
    // Profit range: -8% to +15% of trade amount per session
    const pnl = parseFloat(((Math.random() * 0.23 - 0.08) * amount).toFixed(2));
    const isWin = pnl > 0;

    setSessions((s) => { const n = s + 1; return n; });
    setTotalPnl((p) => parseFloat((p + pnl).toFixed(2)));
    setTotalTrades((n) => n + 1);
    if (isWin) setWins((w) => w + 1);
    setStatus("idle");
    setProgress(100);

    addLog(
      isWin ? "success" : "warning",
      `Session complete — ${isWin ? "PROFIT" : "LOSS"}: ${pnl >= 0 ? "+" : ""}$${Math.abs(pnl).toFixed(2)} USDT`
    );
    toast({
      title: isWin ? `Profit: +$${pnl.toFixed(2)}` : `Loss: -$${Math.abs(pnl).toFixed(2)}`,
      description: isWin ? "Successful trade session completed." : "Session ended with a loss.",
      variant: isWin ? "default" : "destructive",
    });
  }, [addLog, toast]);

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
            onSuccess: (bot) => {
              setActiveBotId(bot.id);
              botId = bot.id;
              queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
              res();
            },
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
    sessionCompleteRef.current = false;
    addLog("info", `Bot started on ${pair} | Amount: $${tradeAmount} | Duration: ${duration.label}`);

    let elapsed = 0;
    timerRef.current = setInterval(() => {
      elapsed += 1;
      const remaining = total - elapsed;
      setTimeLeft(remaining);
      setProgress(Math.round((elapsed / total) * 100));

      if (remaining <= 0 && !sessionCompleteRef.current) {
        sessionCompleteRef.current = true;
        clearTimers();
        handleSessionComplete();
        if (botId) {
          updateBotMutation.mutate({ id: botId, data: { status: "stopped" } }, {
            onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
          });
        }
      }
    }, 1000);

    logRef.current = setInterval(() => {
      const msg = LOG_MESSAGES[Math.floor(Math.random() * LOG_MESSAGES.length)];
      addLog(msg.type, msg.text);
    }, 1400 + Math.random() * 1600);
  };

  const handlePause = () => {
    clearTimers();
    setStatus("paused");
    if (activeBotId) {
      updateBotMutation.mutate({ id: activeBotId, data: { status: "stopped" } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() }),
      });
    }
    addLog("warning", "Bot paused by user");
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
    addLog("warning", "Bot stopped by user");
  };

  const handleDelete = (id: number) => {
    deleteBotMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Bot deleted" });
        if (activeBotId === id) {
          clearTimers();
          setActiveBotId(null);
          setStatus("idle");
        }
        queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
    });
  };

  const handleResetStats = () => {
    setSessions(0); setTotalPnl(0); setWins(0); setTotalTrades(0);
    saveStats({ sessions: 0, totalPnl: 0, wins: 0, totalTrades: 0 });
    toast({ title: "Stats reset" });
  };

  useEffect(() => () => clearTimers(), []);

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
                <SelectTrigger className="bg-background border-border h-12 text-white" data-testid="select-pair">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAIRS.map((p) => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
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
                data-testid="input-trade-amount"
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
                <SelectTrigger className="bg-background border-border h-12 text-white" data-testid="select-duration">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Button
                onClick={handleStart}
                disabled={status === "running" || createBotMutation.isPending}
                className="h-12 bg-green-600 hover:bg-green-500 text-white font-bold"
                data-testid="button-start"
              >
                Start
              </Button>
              <Button
                onClick={handlePause}
                disabled={status !== "running"}
                className="h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-bold"
                data-testid="button-pause"
              >
                Pause
              </Button>
              <Button
                onClick={handleStop}
                disabled={status === "idle"}
                className="h-12 bg-red-700 hover:bg-red-600 text-white font-bold"
                data-testid="button-stop"
              >
                Stop
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "CURRENT BALANCE", value: `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, pnl: undefined },
            { label: "TRADE AMOUNT", value: `$${parseFloat(tradeAmount || "0").toLocaleString("en-US")}`, pnl: undefined },
            { label: "DURATION", value: duration.label.replace(" Minute", " min").replace(" Minutes", " min").replace(" Hour", " hr"), pnl: undefined },
            { label: "SESSIONS", value: sessions.toString(), pnl: undefined },
            { label: "TOTAL P/L", value: `${totalPnl >= 0 ? "+" : "-"}$${Math.abs(totalPnl).toFixed(2)}`, pnl: totalPnl },
            { label: "WIN RATE", value: `${winRate}%`, winRate },
          ].map(({ label, value, pnl, winRate: wr }) => (
            <div
              key={label}
              className="bg-card border border-primary/20 rounded-lg p-4"
              style={{ borderLeft: "3px solid hsl(var(--primary))" }}
            >
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
              <p className={`text-xl font-bold font-mono ${
                pnl !== undefined
                  ? pnl >= 0 ? "text-green-400" : "text-red-400"
                  : wr !== undefined
                    ? wr >= 50 ? "text-green-400" : wr > 0 ? "text-yellow-400" : "text-white"
                    : "text-white"
              }`}>
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Reset Stats */}
        {totalTrades > 0 && (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetStats}
              className="text-xs text-muted-foreground hover:text-destructive"
            >
              Reset Stats
            </Button>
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
            </div>
            <div className="text-center">
              <p className="text-5xl font-mono font-bold text-primary tracking-widest">
                {formatTime(timeLeft)}
              </p>
            </div>
            <div className="space-y-1">
              <div className="h-2 bg-background rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-green-500 to-primary transition-all duration-1000"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-center text-muted-foreground">Cycle</p>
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
            <div className="bg-background rounded-lg p-4 h-52 overflow-y-auto space-y-2 font-mono text-sm">
              {logs.length === 0 ? (
                <p className="text-muted-foreground text-xs">No logs yet. Start the bot to begin trading.</p>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-muted-foreground shrink-0">[{log.time}]</span>
                    <span className={logColor(log.type)}>{log.text}</span>
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </CardContent>
        </Card>

        {/* Saved Bots List */}
        {!isLoading && bots.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Saved Bots</h3>
            {bots.map((bot) => (
              <div key={bot.id} className="flex items-center justify-between bg-card border border-border rounded-lg px-4 py-3">
                <div>
                  <p className="font-medium text-white text-sm">{bot.name}</p>
                  <p className="text-xs text-muted-foreground">{bot.pair} · {bot.strategy} · <span className={bot.status === "running" ? "text-green-400" : "text-muted-foreground"}>{bot.status}</span></p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-red-400"
                  onClick={() => handleDelete(bot.id)}
                  data-testid={`button-delete-bot-${bot.id}`}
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
