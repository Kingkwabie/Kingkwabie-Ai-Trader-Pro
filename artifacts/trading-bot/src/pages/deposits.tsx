import { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useGetDeposits, useCreateDeposit, getGetDepositsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const SUGGESTED_AMOUNTS = [50, 100, 150, 200, 250, 300, 500];

export default function Deposits() {
  const [step, setStep] = useState(1);
  const [amount, setAmount] = useState<string>("");
  const [coin, setCoin] = useState<string>("USDT");
  const [network, setNetwork] = useState<string>("TRC20");
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: deposits, isLoading } = useGetDeposits();
  const createDepositMutation = useCreateDeposit();

  const handleNext = () => {
    if (step === 1) {
      if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
        toast({ title: "Invalid amount", description: "Please enter a valid amount greater than 0", variant: "destructive" });
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handlePay = () => {
    createDepositMutation.mutate({
      data: {
        amount: Number(amount),
        coin,
        network
      }
    }, {
      onSuccess: () => {
        toast({ title: "Deposit Initiated", description: "Your deposit request has been created successfully." });
        queryClient.invalidateQueries({ queryKey: getGetDepositsQueryKey() });
        setStep(1);
        setAmount("");
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to initiate deposit", variant: "destructive" });
      }
    });
  };

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Fund Your Account</h1>
          <p className="text-muted-foreground mt-1">Add funds to start running your trading bots.</p>
        </div>

        <Card className="bg-card border-border">
          <CardHeader>
            <div className="flex items-center gap-2 mb-4">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>1</div>
              <div className={`h-1 flex-1 ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>2</div>
              <div className={`h-1 flex-1 ${step >= 3 ? 'bg-primary' : 'bg-muted'}`} />
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 3 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>3</div>
            </div>
            <CardTitle>{step === 1 ? "Enter Amount" : step === 2 ? "Select Crypto & Network" : "Confirm Payment"}</CardTitle>
            <CardDescription>
              {step === 1 ? "How much would you like to deposit in USD?" : step === 2 ? "Choose your preferred cryptocurrency and network." : "Review and confirm your deposit details."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 1 && (
              <div className="space-y-6">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {SUGGESTED_AMOUNTS.map(amt => (
                    <Button
                      key={amt}
                      type="button"
                      variant={amount === amt.toString() ? "default" : "outline"}
                      className={`h-12 ${amount === amt.toString() ? 'border-primary' : 'border-border'}`}
                      onClick={() => setAmount(amt.toString())}
                    >
                      ${amt}
                    </Button>
                  ))}
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Custom Amount (USD)</label>
                  <Input 
                    type="number" 
                    placeholder="Enter amount" 
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-12 text-lg bg-background"
                  />
                </div>
                <Button className="w-full h-12 text-lg" onClick={handleNext}>Continue</Button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Select Crypto</label>
                    <Select value={coin} onValueChange={setCoin}>
                      <SelectTrigger className="h-12 bg-background">
                        <SelectValue placeholder="Select coin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USDT">USDT (Tether)</SelectItem>
                        <SelectItem value="USDC">USDC (USD Coin)</SelectItem>
                        <SelectItem value="BTC">BTC (Bitcoin)</SelectItem>
                        <SelectItem value="ETH">ETH (Ethereum)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">Select Network</label>
                    <Select value={network} onValueChange={setNetwork}>
                      <SelectTrigger className="h-12 bg-background">
                        <SelectValue placeholder="Select network" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TRC20">Tron (TRC20)</SelectItem>
                        <SelectItem value="ERC20">Ethereum (ERC20)</SelectItem>
                        <SelectItem value="BEP20">BNB Smart Chain (BEP20)</SelectItem>
                        <SelectItem value="SOL">Solana</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(1)}>Back</Button>
                  <Button className="flex-1 h-12" onClick={handleNext}>Continue</Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div className="bg-background rounded-lg border border-border p-6 space-y-4">
                  <div className="flex justify-between items-center pb-4 border-b border-border">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-bold text-xl">${Number(amount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center pb-4 border-b border-border">
                    <span className="text-muted-foreground">Asset</span>
                    <span className="font-medium">{coin}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Network</span>
                    <span className="font-medium">{network}</span>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 h-12" onClick={() => setStep(2)}>Back</Button>
                  <Button className="flex-1 h-12" onClick={handlePay} disabled={createDepositMutation.isPending}>
                    {createDepositMutation.isPending ? "Processing..." : "Confirm & Pay"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">Deposit History</h2>
          <div className="border border-border rounded-lg bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Coin/Network</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Loading history...</TableCell>
                  </TableRow>
                ) : deposits && deposits.length > 0 ? (
                  deposits.map(deposit => (
                    <TableRow key={deposit.id} className="border-border">
                      <TableCell className="text-muted-foreground">{format(new Date(deposit.createdAt), "MMM d, yyyy HH:mm")}</TableCell>
                      <TableCell className="font-mono font-medium">${deposit.amount.toFixed(2)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{deposit.coin}</span>
                          <span className="text-xs px-2 py-0.5 bg-muted rounded text-muted-foreground">{deposit.network}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-1 rounded font-medium capitalize ${
                          deposit.status === 'completed' ? 'bg-success/10 text-success' : 
                          deposit.status === 'pending' ? 'bg-primary/10 text-primary' : 
                          'bg-destructive/10 text-destructive'
                        }`}>
                          {deposit.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No deposits found</TableCell>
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
