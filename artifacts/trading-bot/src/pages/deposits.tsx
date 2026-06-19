import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AppLayout } from "@/components/layout/app-layout";
import { useGetDeposits, useCreateDeposit, getGetDepositsQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Copy, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const SUGGESTED_AMOUNTS = [50, 100, 150, 200, 250, 300, 500];

const COIN_NETWORKS: Record<string, string[]> = {
  USDT: ["TRC20", "ERC20", "BEP20"],
  USDC: ["ERC20", "BEP20"],
  BTC: ["BTC"],
  ETH: ["ERC20", "BEP20"],
};

const NETWORK_LABELS: Record<string, string> = {
  TRC20: "Tron (TRC20) — lowest fees",
  ERC20: "Ethereum (ERC20)",
  BEP20: "BNB Smart Chain (BEP20)",
  BTC: "Bitcoin Network",
  SOL: "Solana",
};

function useDepositAddress(coin: string, network: string, enabled: boolean) {
  return useQuery({
    queryKey: ["depositAddress", coin, network],
    queryFn: async () => {
      const token = localStorage.getItem("authToken");
      const res = await fetch(`/api/deposits/address?coin=${coin}&network=${network}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch deposit address");
      return res.json() as Promise<{
        address: string;
        coin: string;
        network: string;
        tag?: string;
        qrData: string;
        fallback?: boolean;
      }>;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export default function Deposits() {
  const [step, setStep] = useState(1);
  const [amount, setAmount] = useState<string>("");
  const [coin, setCoin] = useState<string>("USDT");
  const [network, setNetwork] = useState<string>("TRC20");
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: deposits, isLoading: isDepositsLoading } = useGetDeposits();
  const createDepositMutation = useCreateDeposit();

  const {
    data: addressData,
    isLoading: isAddressLoading,
    isError: isAddressError,
  } = useDepositAddress(coin, network, step === 3);

  const handleCoinChange = (val: string) => {
    setCoin(val);
    const nets = COIN_NETWORKS[val] ?? [];
    if (!nets.includes(network)) setNetwork(nets[0] ?? "");
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleNext = () => {
    if (step === 1) {
      if (!amount || isNaN(Number(amount)) || Number(amount) < 50) {
        toast({ title: "Minimum $50", description: "Please enter at least $50 to continue.", variant: "destructive" });
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleConfirmPaid = () => {
    setConfirmed(true);
    createDepositMutation.mutate(
      { data: { amount: Number(amount), coin, network } },
      {
        onSuccess: () => {
          toast({ title: "Deposit Submitted ✓", description: "Your deposit is being verified. Balance will update shortly." });
          queryClient.invalidateQueries({ queryKey: getGetDepositsQueryKey() });
          setStep(1);
          setAmount("");
          setConfirmed(false);
        },
        onError: (err: any) => {
          toast({ title: "Error", description: err.message ?? "Failed to submit deposit", variant: "destructive" });
          setConfirmed(false);
        },
      }
    );
  };

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Fund Your Account</h1>
          <p className="text-muted-foreground mt-1">Deposit crypto to start running your trading bots.</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                step >= s ? "bg-primary text-black" : "bg-muted text-muted-foreground"
              }`}>{s}</div>
              {s < 3 && <div className={`h-1 flex-1 mx-2 transition-all ${step > s ? "bg-primary" : "bg-muted"}`} />}
            </div>
          ))}
        </div>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">
              {step === 1 && "Enter Amount"}
              {step === 2 && "Select Asset & Network"}
              {step === 3 && "Scan to Pay"}
            </CardTitle>
            <CardDescription>
              {step === 1 && "How much would you like to deposit (USD equivalent)?"}
              {step === 2 && "Choose cryptocurrency and blockchain network."}
              {step === 3 && `Send exactly ${coin} to the address below. Then click "I've Paid".`}
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4">
            {/* ── Step 1 ── */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="grid grid-cols-4 gap-2">
                  {SUGGESTED_AMOUNTS.map((amt) => (
                    <Button
                      key={amt}
                      type="button"
                      variant={amount === amt.toString() ? "default" : "outline"}
                      className="h-11"
                      onClick={() => setAmount(amt.toString())}
                    >
                      ${amt}
                    </Button>
                  ))}
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block text-muted-foreground">Custom Amount (USD)</label>
                  <Input
                    type="number"
                    placeholder="e.g. 500"
                    value={amount}
                    min={50}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-12 text-lg bg-background"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Minimum deposit: $50</p>
                </div>
                <Button className="w-full h-12 text-base font-semibold" onClick={handleNext}>
                  Continue →
                </Button>
              </div>
            )}

            {/* ── Step 2 ── */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <label className="text-sm font-medium mb-2 block text-muted-foreground">Cryptocurrency</label>
                  <Select value={coin} onValueChange={handleCoinChange}>
                    <SelectTrigger className="h-12 bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USDT">USDT — Tether USD</SelectItem>
                      <SelectItem value="USDC">USDC — USD Coin</SelectItem>
                      <SelectItem value="BTC">BTC — Bitcoin</SelectItem>
                      <SelectItem value="ETH">ETH — Ethereum</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block text-muted-foreground">Network</label>
                  <div className="space-y-2">
                    {(COIN_NETWORKS[coin] ?? []).map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setNetwork(net)}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border transition-all text-left ${
                          network === net
                            ? "border-primary bg-primary/5 text-white"
                            : "border-border bg-background text-muted-foreground hover:border-muted-foreground"
                        }`}
                      >
                        <span className="font-medium">{net}</span>
                        <span className="text-xs">{NETWORK_LABELS[net]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(1)}>← Back</Button>
                  <Button className="flex-1 h-12 font-semibold" onClick={handleNext}>Continue →</Button>
                </div>
              </div>
            )}

            {/* ── Step 3 — QR Code ── */}
            {step === 3 && (
              <div className="space-y-5">
                {/* Summary */}
                <div className="bg-background rounded-lg border border-border divide-y divide-border text-sm">
                  <div className="flex justify-between px-4 py-3">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-bold text-white">${Number(amount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between px-4 py-3">
                    <span className="text-muted-foreground">Asset</span>
                    <span className="font-semibold text-primary">{coin}</span>
                  </div>
                  <div className="flex justify-between px-4 py-3">
                    <span className="text-muted-foreground">Network</span>
                    <span className="font-semibold">{network}</span>
                  </div>
                </div>

                {/* QR Code area */}
                <div className="flex flex-col items-center gap-4">
                  {isAddressLoading && (
                    <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      <p className="text-sm">Generating deposit address…</p>
                    </div>
                  )}

                  {isAddressError && (
                    <div className="flex items-center gap-2 text-destructive text-sm py-4">
                      <AlertCircle className="w-4 h-4" />
                      Could not load deposit address. Please try again.
                    </div>
                  )}

                  {addressData && (
                    <>
                      {/* QR Code */}
                      <div className="p-4 bg-white rounded-2xl shadow-lg">
                        <QRCodeSVG
                          value={addressData.qrData}
                          size={200}
                          level="H"
                          includeMargin={false}
                          imageSettings={{
                            src: "/icon.png",
                            x: undefined,
                            y: undefined,
                            height: 32,
                            width: 32,
                            excavate: true,
                          }}
                        />
                      </div>

                      <p className="text-xs text-muted-foreground text-center">
                        Scan with your Binance app or any crypto wallet
                      </p>

                      {/* Address box */}
                      <div className="w-full bg-background border border-border rounded-lg p-3">
                        <p className="text-xs text-muted-foreground mb-1 font-medium">
                          {coin} Deposit Address ({network})
                        </p>
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-xs text-white flex-1 break-all leading-relaxed">
                            {addressData.address}
                          </p>
                          <button
                            onClick={() => handleCopy(addressData.address)}
                            className="shrink-0 p-2 hover:bg-muted rounded-md transition-colors"
                            title="Copy address"
                          >
                            {copied
                              ? <CheckCircle2 className="w-4 h-4 text-green-400" />
                              : <Copy className="w-4 h-4 text-muted-foreground" />}
                          </button>
                        </div>
                        {addressData.tag && (
                          <div className="mt-2 pt-2 border-t border-border">
                            <p className="text-xs text-muted-foreground mb-0.5">Memo / Tag (required)</p>
                            <div className="flex items-center gap-2">
                              <p className="font-mono text-xs text-yellow-400 font-bold">{addressData.tag}</p>
                              <button onClick={() => handleCopy(addressData.tag!)} className="p-1 hover:bg-muted rounded">
                                <Copy className="w-3 h-3 text-muted-foreground" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {addressData.fallback && (
                        <div className="flex items-start gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-xs text-yellow-400">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>Using platform wallet address. Send only <strong>{coin}</strong> on the <strong>{network}</strong> network.</span>
                        </div>
                      )}

                      <div className="w-full bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300 space-y-1">
                        <p className="font-semibold">⚠ Important</p>
                        <p>Only send <strong>{coin}</strong> via <strong>{network}</strong> to this address. Sending any other asset or using the wrong network will result in permanent loss of funds.</p>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(2)}>← Back</Button>
                  <Button
                    className="flex-1 h-12 font-semibold bg-green-600 hover:bg-green-700 text-white"
                    onClick={handleConfirmPaid}
                    disabled={createDepositMutation.isPending || confirmed || !addressData}
                  >
                    {createDepositMutation.isPending ? (
                      <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Processing…</span>
                    ) : (
                      "✓ I've Paid — Confirm Deposit"
                    )}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Deposit history */}
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-white">Deposit History</h2>
          <div className="border border-border rounded-lg bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Asset / Network</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isDepositsLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">Loading…</TableCell>
                  </TableRow>
                ) : deposits && deposits.length > 0 ? (
                  deposits.map((deposit) => (
                    <TableRow key={deposit.id} className="border-border">
                      <TableCell className="text-muted-foreground text-sm">
                        {format(new Date(deposit.createdAt), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="font-mono font-semibold">${deposit.amount.toFixed(2)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary">{deposit.coin}</span>
                          <span className="text-xs px-2 py-0.5 bg-muted rounded text-muted-foreground">{deposit.network}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-1 rounded font-medium capitalize ${
                          deposit.status === "completed" ? "bg-green-500/10 text-green-400" :
                          deposit.status === "pending" ? "bg-yellow-500/10 text-yellow-400" :
                          "bg-red-500/10 text-red-400"
                        }`}>
                          {deposit.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">No deposits yet</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
