import { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2, AlertCircle, Eye, EyeOff, ExternalLink,
  Loader2, Link2, Link2Off, ShieldCheck, KeyRound, Copy, CheckCheck
} from "lucide-react";

interface BinanceStatus {
  connected: boolean;
  maskedKey?: string;
  usdtBalance?: number;
}

function authFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("authToken");
  return fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...options?.headers },
  });
}

function useBinanceStatus() {
  return useQuery<BinanceStatus>({
    queryKey: ["binanceStatus"],
    queryFn: async () => {
      const res = await authFetch("/api/settings/binance");
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    staleTime: 30_000,
  });
}

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useBinanceStatus();

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [copiedStep, setCopiedStep] = useState<number | null>(null);

  const connectMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/settings/binance", {
        method: "POST",
        body: JSON.stringify({ apiKey, apiSecret }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Connection failed");
      return data as BinanceStatus & { usdtBalance?: number };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["binanceStatus"], data);
      setApiKey("");
      setApiSecret("");
      toast({
        title: "Binance Connected ✓",
        description: data.usdtBalance !== undefined
          ? `Account verified. USDT Balance: $${data.usdtBalance.toFixed(2)}`
          : "Keys saved — connection will be verified when the app is deployed outside this region.",
      });
    },
    onError: (err: Error) => {
      toast({ title: "Connection Failed", description: err.message, variant: "destructive" });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/settings/binance", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to disconnect");
      return res.json() as Promise<BinanceStatus>;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["binanceStatus"], data);
      toast({ title: "Disconnected", description: "Your Binance API keys have been removed." });
    },
  });

  const handleCopy = (text: string, step: number) => {
    navigator.clipboard.writeText(text);
    setCopiedStep(step);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  const steps = [
    {
      n: 1,
      title: "Log in to Binance",
      description: "Go to binance.com and sign in to your account.",
      action: (
        <a
          href="https://www.binance.com/en/my/settings/api-management"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline mt-1"
        >
          Open API Management <ExternalLink className="w-3 h-3" />
        </a>
      ),
    },
    {
      n: 2,
      title: "Create a new API key",
      description: 'Click "Create API" → choose "System Generated" → give it a label like "KingkwabieBot".',
    },
    {
      n: 3,
      title: "Set permissions",
      description: 'Enable "Enable Spot & Margin Trading". For IP restriction, select "Unrestricted" unless you know your server IP.',
    },
    {
      n: 4,
      title: "Copy your keys",
      description: "Copy the API Key and Secret Key shown. The Secret is only shown once — save it immediately.",
    },
  ];

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div>
          <h1 className="text-3xl font-bold text-white">Settings</h1>
          <p className="text-muted-foreground mt-1">Connect your personal Binance account so the bot trades on your behalf.</p>
        </div>

        {/* Connection Status Card */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${status?.connected ? "bg-green-500/15" : "bg-muted"}`}>
                {isLoading
                  ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  : status?.connected
                    ? <CheckCircle2 className="w-5 h-5 text-green-400" />
                    : <Link2Off className="w-5 h-5 text-muted-foreground" />
                }
              </div>
              <div>
                <CardTitle className="text-base">
                  {isLoading ? "Checking…" : status?.connected ? "Binance Connected" : "Not Connected"}
                </CardTitle>
                {status?.connected && status.maskedKey && (
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{status.maskedKey}</p>
                )}
              </div>
              {status?.connected && (
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                  onClick={() => disconnectMutation.mutate()}
                  disabled={disconnectMutation.isPending}
                >
                  {disconnectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2Off className="w-4 h-4" />}
                  <span className="ml-1.5">Disconnect</span>
                </Button>
              )}
            </div>
          </CardHeader>
        </Card>

        {/* Setup Instructions */}
        {!status?.connected && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="w-5 h-5 text-primary" /> How to get your Binance API Keys
              </CardTitle>
              <CardDescription>Follow these steps to generate your API keys on Binance.</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="space-y-4">
                {steps.map((step) => (
                  <li key={step.n} className="flex gap-4">
                    <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {step.n}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-white">{step.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.description}</p>
                      {step.action}
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}

        {/* Connect Form */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="w-5 h-5 text-primary" />
              {status?.connected ? "Update API Keys" : "Enter Your Binance API Keys"}
            </CardTitle>
            <CardDescription>
              Your keys are stored securely and never shared. They are only used to execute trades on your behalf.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                connectMutation.mutate();
              }}
            >
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">API Key</label>
                <Input
                  placeholder="Paste your Binance API Key here"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="h-11 bg-background font-mono text-sm"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">API Secret</label>
                <div className="relative">
                  <Input
                    type={showSecret ? "text" : "password"}
                    placeholder="Paste your Binance API Secret here"
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    className="h-11 bg-background font-mono text-sm pr-10"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="bg-yellow-500/8 border border-yellow-500/20 rounded-lg p-3 flex gap-2 text-xs text-yellow-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Only enable <strong>Spot & Margin Trading</strong> permission. Never enable withdrawals.
                  Set IP restriction to <strong>Unrestricted</strong> unless you know your server IP.
                </span>
              </div>

              <Button
                type="submit"
                className="w-full h-11 font-semibold"
                disabled={connectMutation.isPending || !apiKey.trim() || !apiSecret.trim()}
              >
                {connectMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Verifying with Binance…
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Link2 className="w-4 h-4" />
                    {status?.connected ? "Update & Reconnect" : "Connect Binance Account"}
                  </span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Security note */}
        <div className="flex gap-3 bg-muted/30 border border-border rounded-lg p-4 text-sm text-muted-foreground">
          <ShieldCheck className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-white">Your keys are private</p>
            <p className="text-xs leading-relaxed">
              API keys are stored encrypted in our database. The Secret is never returned to the browser after saving.
              You can disconnect and delete your keys at any time.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
