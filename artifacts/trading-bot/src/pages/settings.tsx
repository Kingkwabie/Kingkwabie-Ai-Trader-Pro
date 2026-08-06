import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2, AlertCircle, Eye, EyeOff, ExternalLink,
  Loader2, Link2, Link2Off, ShieldCheck, KeyRound, FlaskConical,
  ToggleLeft, ToggleRight, Wifi, WifiOff, Info,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
interface LiveStatus   { connected: boolean; maskedKey?: string; usdtBalance?: number }
interface TestnetStatus {
  connected: boolean; maskedKey?: string; usdtBalance?: number; futuresUsdtBalance?: number;
  testnetMode: boolean; hasTestnetKeys: boolean;
}

// ── Auth fetch helper ─────────────────────────────────────────────────────────
function authFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("authToken");
  return fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...options?.headers },
  });
}

// ── Queries ───────────────────────────────────────────────────────────────────
function useLiveStatus() {
  return useQuery<LiveStatus>({
    queryKey: ["binanceLiveStatus"],
    queryFn: async () => { const r = await authFetch("/api/settings/binance"); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: 30_000,
  });
}

function useTestnetConfig() {
  return useQuery<TestnetStatus>({
    queryKey: ["binanceTestnetConfig"],
    queryFn: async () => { const r = await authFetch("/api/settings/testnet-mode"); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: 30_000,
  });
}

// ── Environment badge ─────────────────────────────────────────────────────────
function EnvBadge({ testnet }: { testnet: boolean }) {
  return testnet ? (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
      <FlaskConical className="w-3 h-3" /> TESTNET
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-500/15 text-green-400 border border-green-500/30">
      <Wifi className="w-3 h-3" /> LIVE
    </span>
  );
}

// ── Secret Input ──────────────────────────────────────────────────────────────
function SecretInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 bg-background font-mono text-sm pr-10"
        autoComplete="off" spellCheck={false}
      />
      <button type="button" onClick={() => setShow((v) => !v)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors">
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
export default function Settings() {
  const { toast }        = useToast();
  const queryClient      = useQueryClient();

  const { data: liveStatus,    isLoading: liveLoading }    = useLiveStatus();
  const { data: testnetConfig, isLoading: testnetLoading } = useTestnetConfig();

  const [liveKey,    setLiveKey]    = useState("");
  const [liveSecret, setLiveSecret] = useState("");
  const [tnKey,      setTnKey]      = useState("");
  const [tnSecret,   setTnSecret]   = useState("");

  const isTestnet = testnetConfig?.testnetMode ?? false;

  // ── Mutations: Live ────────────────────────────────────────────────────────
  const connectLive = useMutation({
    mutationFn: async () => {
      const r = await authFetch("/api/settings/binance", { method: "POST", body: JSON.stringify({ apiKey: liveKey, apiSecret: liveSecret }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Connection failed"); return d as LiveStatus & { usdtBalance?: number };
    },
    onSuccess: (d) => {
      queryClient.setQueryData(["binanceLiveStatus"], d);
      setLiveKey(""); setLiveSecret("");
      toast({ title: "Live Binance Connected ✓", description: d.usdtBalance !== undefined ? `USDT Balance: $${d.usdtBalance.toFixed(2)}` : "Keys saved — will verify on live server." });
    },
    onError: (e: Error) => toast({ title: "Connection Failed", description: e.message, variant: "destructive" }),
  });

  const disconnectLive = useMutation({
    mutationFn: async () => { const r = await authFetch("/api/settings/binance", { method: "DELETE" }); return r.json() as Promise<LiveStatus>; },
    onSuccess: (d) => { queryClient.setQueryData(["binanceLiveStatus"], d); toast({ title: "Live keys removed" }); },
  });

  // ── Mutations: Testnet keys ────────────────────────────────────────────────
  const connectTestnet = useMutation({
    mutationFn: async () => {
      const r = await authFetch("/api/settings/binance/testnet", { method: "POST", body: JSON.stringify({ apiKey: tnKey, apiSecret: tnSecret }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Connection failed"); return d;
    },
    onSuccess: (d) => {
      queryClient.invalidateQueries({ queryKey: ["binanceTestnetConfig"] });
      setTnKey(""); setTnSecret("");
      const parts = [`Spot USDT: $${(d.usdtBalance ?? 0).toFixed(2)}`];
      if (d.futuresUsdtBalance !== undefined) parts.push(`Futures USDT: $${d.futuresUsdtBalance.toFixed(2)}`);
      toast({ title: "Testnet Connected ✓", description: parts.join(" · ") });
    },
    onError: (e: Error) => toast({ title: "Testnet Connection Failed", description: e.message, variant: "destructive" }),
  });

  const disconnectTestnet = useMutation({
    mutationFn: async () => { const r = await authFetch("/api/settings/binance/testnet", { method: "DELETE" }); return r.json(); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["binanceTestnetConfig"] }); toast({ title: "Testnet keys removed" }); },
  });

  // ── Mutation: Toggle testnet mode ──────────────────────────────────────────
  const toggleTestnet = useMutation({
    mutationFn: async (enabled: boolean) => {
      const r = await authFetch("/api/settings/testnet-mode", { method: "POST", body: JSON.stringify({ enabled }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Failed"); return d;
    },
    onSuccess: (d) => {
      queryClient.setQueryData(["binanceTestnetConfig"], (prev: any) => ({ ...prev, ...d }));
      toast({
        title: d.testnetMode ? "Testnet Mode ON" : "Live Mode ON",
        description: d.testnetMode
          ? "All trades & balances will now use Binance Testnet."
          : "All trades & balances will now use Binance Live.",
      });
    },
    onError: (e: Error) => toast({ title: "Failed to toggle mode", description: e.message, variant: "destructive" }),
  });

  const isLoading = liveLoading || testnetLoading;

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* ── Page header with active environment badge ── */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Settings</h1>
            <p className="text-muted-foreground mt-1">Manage your Binance API connections and trading environment.</p>
          </div>
          {!isLoading && <EnvBadge testnet={isTestnet} />}
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            TESTNET MODE TOGGLE — top of page, hard to miss
        ════════════════════════════════════════════════════════════════════ */}
        <Card className={`border-2 transition-colors ${isTestnet ? "border-amber-500/50 bg-amber-500/5" : "border-border bg-card"}`}>
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${isTestnet ? "bg-amber-500/20" : "bg-muted"}`}>
                <FlaskConical className={`w-6 h-6 ${isTestnet ? "text-amber-400" : "text-muted-foreground"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-base font-bold text-white">Testnet Mode</h2>
                  <EnvBadge testnet={isTestnet} />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isTestnet
                    ? "Active — all trades, balances, and orders use Binance Testnet. Live account is untouched."
                    : "Inactive — using Binance Live. Enable to switch to the safe testing environment."}
                </p>
              </div>
              <button
                onClick={() => toggleTestnet.mutate(!isTestnet)}
                disabled={toggleTestnet.isPending || isLoading}
                className="shrink-0 disabled:opacity-50 transition-opacity"
                aria-label="Toggle testnet mode"
              >
                {toggleTestnet.isPending
                  ? <Loader2 className="w-10 h-10 animate-spin text-muted-foreground" />
                  : isTestnet
                    ? <ToggleRight className="w-14 h-14 text-amber-400" />
                    : <ToggleLeft  className="w-14 h-14 text-muted-foreground" />
                }
              </button>
            </div>

            {/* Separation warning */}
            <div className="mt-4 flex gap-2 items-start text-xs p-3 rounded-lg bg-background/60 border border-border">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-400" />
              <span className="text-muted-foreground">
                Live and Testnet credentials are <strong className="text-white">stored separately</strong> and never mixed.
                Switching modes does not delete your other set of keys.
              </span>
            </div>
          </CardContent>
        </Card>

        {/* ════════════════════════════════════════════════════════════════════
            LIVE API — connection status + form
        ════════════════════════════════════════════════════════════════════ */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-green-400" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Live Binance API</h2>
            {isTestnet && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded ml-auto">inactive while Testnet is ON</span>
            )}
          </div>

          {/* Live status card */}
          <Card className={`bg-card border transition-colors ${isTestnet ? "border-border opacity-60" : "border-green-500/30"}`}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${liveStatus?.connected ? "bg-green-500/15" : "bg-muted"}`}>
                  {liveLoading
                    ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                    : liveStatus?.connected
                      ? <CheckCircle2 className="w-5 h-5 text-green-400" />
                      : <Link2Off className="w-5 h-5 text-muted-foreground" />}
                </div>
                <div>
                  <CardTitle className="text-base">
                    {liveLoading ? "Checking…" : liveStatus?.connected ? "Connected — Binance Live" : "Not Connected"}
                  </CardTitle>
                  {liveStatus?.connected && liveStatus.maskedKey && (
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{liveStatus.maskedKey}</p>
                  )}
                </div>
                {liveStatus?.connected && (
                  <Button variant="outline" size="sm"
                    className="ml-auto text-destructive hover:bg-destructive/10 border-destructive/30"
                    onClick={() => disconnectLive.mutate()} disabled={disconnectLive.isPending}>
                    {disconnectLive.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2Off className="w-4 h-4" />}
                    <span className="ml-1.5">Disconnect</span>
                  </Button>
                )}
              </div>
            </CardHeader>
          </Card>

          {/* Live keys form */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="w-5 h-5 text-green-400" />
                {liveStatus?.connected ? "Update Live API Keys" : "Enter Live API Keys"}
              </CardTitle>
              <CardDescription>Keys used for real trading on Binance.com. Only enable Spot & Margin Trading permission.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); connectLive.mutate(); }}>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">API Key</label>
                  <Input placeholder="Live Binance API Key" value={liveKey} onChange={(e) => setLiveKey(e.target.value)}
                    className="h-11 bg-background font-mono text-sm" autoComplete="off" spellCheck={false} />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">API Secret</label>
                  <SecretInput value={liveSecret} onChange={setLiveSecret} placeholder="Live Binance API Secret" />
                </div>
                <div className="flex gap-2 items-start p-3 rounded-lg bg-yellow-500/8 border border-yellow-500/20 text-xs text-yellow-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Only enable <strong>Spot & Margin Trading</strong>. Never enable withdrawals.</span>
                </div>
                <Button type="submit" className="w-full h-11 font-semibold bg-green-700 hover:bg-green-600 text-white"
                  disabled={connectLive.isPending || !liveKey.trim() || !liveSecret.trim()}>
                  {connectLive.isPending
                    ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Verifying…</>
                    : <><Link2 className="w-4 h-4 mr-2" />{liveStatus?.connected ? "Update Live Keys" : "Connect Live Account"}</>}
                </Button>
                <a href="https://www.binance.com/en/my/settings/api-management" target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 text-xs text-primary hover:underline">
                  Open Binance API Management <ExternalLink className="w-3 h-3" />
                </a>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            TESTNET API — connection status + form
        ════════════════════════════════════════════════════════════════════ */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Testnet API</h2>
            {isTestnet && (
              <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded ml-auto">currently active</span>
            )}
          </div>

          {/* Testnet status card */}
          <Card className={`bg-card border transition-colors ${isTestnet ? "border-amber-500/40" : "border-border"}`}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${testnetConfig?.hasTestnetKeys ? "bg-amber-500/15" : "bg-muted"}`}>
                  {testnetLoading
                    ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                    : testnetConfig?.hasTestnetKeys
                      ? <CheckCircle2 className="w-5 h-5 text-amber-400" />
                      : <WifiOff className="w-5 h-5 text-muted-foreground" />}
                </div>
                <div>
                  <CardTitle className="text-base">
                    {testnetLoading ? "Checking…" : testnetConfig?.hasTestnetKeys ? "Testnet Keys Saved" : "No Testnet Keys"}
                  </CardTitle>
                  {testnetConfig?.maskedTestnetKey && (
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{testnetConfig.maskedTestnetKey}</p>
                  )}
                </div>
                {testnetConfig?.hasTestnetKeys && (
                  <Button variant="outline" size="sm"
                    className="ml-auto text-destructive hover:bg-destructive/10 border-destructive/30"
                    onClick={() => disconnectTestnet.mutate()} disabled={disconnectTestnet.isPending}>
                    {disconnectTestnet.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2Off className="w-4 h-4" />}
                    <span className="ml-1.5">Remove</span>
                  </Button>
                )}
              </div>
            </CardHeader>
          </Card>

          {/* Testnet keys form */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FlaskConical className="w-5 h-5 text-amber-400" />
                {testnetConfig?.hasTestnetKeys ? "Update Testnet Keys" : "Enter Testnet API Keys"}
              </CardTitle>
              <CardDescription>
                Keys for Binance Spot Testnet (<code className="text-xs text-primary">testnet.binance.vision</code>) and optionally Futures Testnet.
                These are completely separate from your live keys.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); connectTestnet.mutate(); }}>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Testnet API Key</label>
                  <Input placeholder="Testnet API Key from testnet.binance.vision" value={tnKey} onChange={(e) => setTnKey(e.target.value)}
                    className="h-11 bg-background font-mono text-sm" autoComplete="off" spellCheck={false} />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Testnet API Secret</label>
                  <SecretInput value={tnSecret} onChange={setTnSecret} placeholder="Testnet API Secret" />
                </div>

                {/* How to get testnet keys */}
                <div className="space-y-2 p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 text-xs text-amber-300/80">
                  <p className="font-semibold text-amber-300">How to get Testnet keys:</p>
                  <ol className="space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://testnet.binance.vision" target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline inline-flex items-center gap-0.5">testnet.binance.vision <ExternalLink className="w-2.5 h-2.5" /></a></li>
                    <li>Log in with GitHub</li>
                    <li>Click <strong className="text-amber-200">"Generate HMAC_SHA256 Key"</strong></li>
                    <li>Copy the API Key and Secret shown</li>
                    <li>Testnet accounts start with 10,000 USDT for testing</li>
                  </ol>
                  <p className="text-amber-400/70 mt-1">Futures Testnet keys are checked automatically if they match your Spot Testnet keys.</p>
                </div>

                <Button type="submit"
                  className="w-full h-11 font-semibold bg-amber-600 hover:bg-amber-500 text-black"
                  disabled={connectTestnet.isPending || !tnKey.trim() || !tnSecret.trim()}>
                  {connectTestnet.isPending
                    ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Verifying with Testnet…</>
                    : <><FlaskConical className="w-4 h-4 mr-2" />{testnetConfig?.hasTestnetKeys ? "Update Testnet Keys" : "Save & Verify Testnet Keys"}</>}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* ── Security note ─────────────────────────────────────────────────── */}
        <div className="flex gap-3 bg-muted/30 border border-border rounded-lg p-4 text-sm text-muted-foreground">
          <ShieldCheck className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-white">Keys are private and isolated</p>
            <p className="text-xs leading-relaxed">
              Live and Testnet API keys are stored in separate encrypted columns in the database.
              The Secret is never returned to the browser after saving.
              Switching between Live and Testnet never overwrites the other set of keys.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
