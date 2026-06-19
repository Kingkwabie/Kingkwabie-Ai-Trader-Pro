import { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useGetWithdrawals, useCreateWithdrawal, getGetWithdrawalsQueryKey, useGetMe } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function Withdrawals() {
  const [amount, setAmount] = useState<string>("");
  const [coin, setCoin] = useState<string>("");
  const [network, setNetwork] = useState<string>("");
  const [walletAddress, setWalletAddress] = useState<string>("");
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: user } = useGetMe();
  const { data: withdrawals, isLoading } = useGetWithdrawals();
  const createWithdrawalMutation = useCreateWithdrawal();

  const handleWithdraw = () => {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      toast({ title: "Invalid amount", description: "Please enter a valid amount", variant: "destructive" });
      return;
    }
    if (user && Number(amount) > user.balance) {
      toast({ title: "Insufficient funds", description: "Amount exceeds your available balance", variant: "destructive" });
      return;
    }
    if (!coin || !network || !walletAddress) {
      toast({ title: "Missing fields", description: "Please fill in all withdrawal details", variant: "destructive" });
      return;
    }

    createWithdrawalMutation.mutate({
      data: {
        amount: Number(amount),
        coin,
        network,
        walletAddress
      }
    }, {
      onSuccess: () => {
        toast({ title: "Withdrawal Requested", description: "Your withdrawal is being processed." });
        queryClient.invalidateQueries({ queryKey: getGetWithdrawalsQueryKey() });
        setAmount("");
        setWalletAddress("");
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to process withdrawal", variant: "destructive" });
      }
    });
  };

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Withdraw Funds</h1>
          <p className="text-muted-foreground mt-1">Transfer your balance to an external wallet.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-card border-border md:col-span-2">
            <CardHeader>
              <CardTitle>Withdrawal Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Select Crypto</label>
                  <Select value={coin} onValueChange={setCoin}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select coin" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USDT">USDT</SelectItem>
                      <SelectItem value="BTC">BTC</SelectItem>
                      <SelectItem value="ETH">ETH</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Select Network</label>
                  <Select value={network} onValueChange={setNetwork}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select network" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TRC20">TRC20</SelectItem>
                      <SelectItem value="ERC20">ERC20</SelectItem>
                      <SelectItem value="BEP20">BEP20</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Withdrawal Address</label>
                <Input 
                  placeholder="Enter destination wallet address" 
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  className="bg-background font-mono text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Amount</label>
                <div className="relative">
                  <Input 
                    type="number"
                    placeholder="0.00" 
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="bg-background pr-16"
                  />
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    className="absolute right-1 top-1 h-7 text-xs text-primary hover:text-primary"
                    onClick={() => user?.balance && setAmount(user.balance.toString())}
                  >
                    MAX
                  </Button>
                </div>
              </div>

              <Button 
                className="w-full mt-4" 
                size="lg"
                onClick={handleWithdraw}
                disabled={createWithdrawalMutation.isPending}
              >
                {createWithdrawalMutation.isPending ? "Processing..." : "Submit Withdrawal"}
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-card border-border h-fit">
            <CardHeader>
              <CardTitle>Available Balance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight text-white mb-2">
                ${user?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Available to withdraw immediately.
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Min. Withdrawal</span>
                  <span className="font-medium text-white">$10.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Network Fee</span>
                  <span className="font-medium text-white">Varies by network</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Processing Time</span>
                  <span className="font-medium text-white">~5-15 mins</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">Withdrawal History</h2>
          <div className="border border-border rounded-lg bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Coin/Network</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Loading history...</TableCell>
                  </TableRow>
                ) : withdrawals && withdrawals.length > 0 ? (
                  withdrawals.map(withdrawal => (
                    <TableRow key={withdrawal.id} className="border-border">
                      <TableCell className="text-muted-foreground whitespace-nowrap">{format(new Date(withdrawal.createdAt), "MMM d, yyyy HH:mm")}</TableCell>
                      <TableCell className="font-mono font-medium">${withdrawal.amount.toFixed(2)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{withdrawal.coin}</span>
                          <span className="text-xs px-2 py-0.5 bg-muted rounded text-muted-foreground">{withdrawal.network}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground max-w-[150px] truncate">
                        {withdrawal.walletAddress}
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-1 rounded font-medium capitalize ${
                          withdrawal.status === 'completed' ? 'bg-success/10 text-success' : 
                          withdrawal.status === 'pending' ? 'bg-primary/10 text-primary' : 
                          'bg-destructive/10 text-destructive'
                        }`}>
                          {withdrawal.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No withdrawals found</TableCell>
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
