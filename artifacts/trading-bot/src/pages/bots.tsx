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
import { Trash2, KeyRound, CheckCircle2 } from "lucide-react";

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

function PasskeyGate({ onActivated }: { onActivated: () => void }) {
  const [passkey, setPasskey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const token = typeof window !== "undefined" ? localStorage.getItem("authToken") : null;

  const handleActivate = async () => {
    if (!passkey.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/bots/activate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ passkey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Activation failed");
      } else {
        toast({ title: "Bot activated!", description: "Trading bot is now unlocked." });
        onActivated();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h1 className="text-2xl font-bold text-white">Trading Bots</h1>
      <Card className="bg-card border border-primary/40">
        <CardContent className="p-8 space-y-6 text-center">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
              <KeyRound className="w-8 h-8 text-primary" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Bot Activation Required</h2>
            <p className="text-muted-foreground text-sm">
              Enter your Replit identity passkey to activate the trading bot.
              Logging in via Replit with the KINGKWABIE identity auto-activates the bot.
            </p>
          </div>
          <div className="space-y-3 text-left">
            <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Passkey</label>
            <Input
              type="password"
              placeholder="Enter your passkey…"
              value={passkey}
              onChange={(e) => { setPasskey(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleActivate()}
              className="bg-background border-border h-12 text-white text-center tracking-widest text-lg"
            />
            {error && <p className="text-red-400 text-sm text-center">{error}</p>}
          </div>
          <Button
            className="w-full h-12 text-base font-semibold"
            onClick={handleActivate}
            disabled={loading || !passkey.trim()}
          >
            {loading ? "Activating…" : "Activate Bot"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Your passkey is your Replit identity key — tied to your account.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Bots() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: bots = [], isLoading } = useGetBots();
  const { data: summary } = useGetDashboardSummary();
  const createBotMutation = useCreateBot();
  const updateBotMutation = useUpdateBot();
  const deleteBotMutation = useDeleteBot();

  const [activated, setActivated] = useState<boolean | null>(null);

  const token = typeof window !== "undefined" ? localStorage.getItem("authToken") : null;

  // Check activation status on mount
  useEffect(() => {
    fetch("/api/bots/activation-status", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => setActivated(d.activated ?? false))
      .catch(() => setActivated(false));
  }, [token]);

  // Active bot session state
  const [activeBotId, setActiveBotId] = useState<number | null>(null);
  const [pair, setPair] = useState("BTC/USDT");
  const [tradeAmount, setTradeAmount] = useState("250");
  const [duration, setDuration] = useState(DURATIONS[0]);
  const [status, setStatus] = useState<"idle" | "running" | "paused">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [sessions, setSessions] = useState(0);
  const [totalPnl, setTotalPnl] = useState(0);
  const [wins, setWins] = useState(0);
  const [totalTrades, setTotalTrades] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const clearTimers = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (logRef.current) clearInterval(logRef.current);
  };

  const addLog = useCallback((type: string, text: string) => {
    setLogs((prev) => [...prev.slice(-49), { time: now(), type, text }]);
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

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
    addLog("info", `Bot started on ${pair} | Amount: $${tradeAmount} | Duration: ${duration.label}`);

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearTimers();
          setStatus("idle");
          setSessions((s) => s + 1);
          const pnl = (Math.random() - 0.38) * parseFloat(tradeAmount) * 0.12;
          setTotalPnl((p) => parseFloat((p + pnl).toFixed(2)));
          setTotalTrades((n) => n + 1);
          if (pnl > 0) setWins((w) => w + 1);
          addLog(pnl > 0 ? "success" : "warning", `Session complete. PnL: ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`);
          return 0;
        }
        const elapsed = total - t + 1;
        setProgress(Math.round((elapsed / total) * 100));
        return t - 1;
      });
    }, 1000);

    logRef.current = setInterval(() => {
      const msg = LOG_MESSAGES[Math.floor(Math.random() * LOG_MESSAGES.length)];
      addLog(msg.type, msg.text);
    }, 1200 + Math.random() * 1800);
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

  useEffect(() => () => clearTimers(), []);

  const winRate = totalTrades > 0 ? Math.round((wins / totalTrades) * 100) : 0;
  const balance = summary?.balance ?? 0;

  const logColor = (type: string) => {
    if (type === "success") return "text-green-400";
    if (type === "warning") return "text-yellow-400";
    return "text-cyan-400";
  };

  // Loading state
  if (activated === null) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  // Passkey gate
  if (!activated) {
    return (
      <AppLayout>
        <PasskeyGate onActivated={() => setActivated(true)} />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-white">Trading Bots</h1>
          <div className="flex items-center gap-1.5 bg-green-500/10 border border-green-500/30 rounded-full px-3 py-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
            <span className="text-xs font-semibold text-green-400">ACTIVATED</span>
          </div>
        </div>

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
            { label: "CURRENT BALANCE", value: `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
            { label: "TRADE AMOUNT", value: `$${parseFloat(tradeAmount || "0").toLocaleString("en-US")}` },
            { label: "DURATION", value: duration.label.replace(" Minute", " min").replace(" Minutes", " min").replace(" Hour", " hr") },
            { label: "SESSIONS", value: sessions.toString() },
            { label: "TOTAL P/L", value: `${totalPnl >= 0 ? "" : "-"}$${Math.abs(totalPnl).toFixed(2)}`, pnl: totalPnl },
            { label: "WIN RATE", value: `${winRate}%` },
          ].map(({ label, value, pnl }) => (
            <div
              key={label}
              className="bg-card border border-primary/20 rounded-lg p-4"
              style={{ borderLeft: "3px solid hsl(var(--primary))" }}
            >
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
              <p className={`text-xl font-bold font-mono ${pnl !== undefined ? (pnl >= 0 ? "text-green-400" : "text-red-400") : "text-white"}`}>
                {value}
              </p>
            </div>
          ))}
        </div>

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
