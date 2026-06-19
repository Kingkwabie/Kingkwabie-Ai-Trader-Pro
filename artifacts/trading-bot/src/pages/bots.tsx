import { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { 
  useGetBots, 
  useCreateBot, 
  useUpdateBot, 
  useDeleteBot, 
  getGetBotsQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Play, Square, Trash2, Bot as BotIcon, Activity, Settings2 } from "lucide-react";

export default function Bots() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: bots, isLoading } = useGetBots();
  const createBotMutation = useCreateBot();
  const updateBotMutation = useUpdateBot();
  const deleteBotMutation = useDeleteBot();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newBot, setNewBot] = useState({ name: "", pair: "BTC/USDT", strategy: "grid" });

  const handleCreateBot = () => {
    if (!newBot.name) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    createBotMutation.mutate({ data: newBot }, {
      onSuccess: () => {
        toast({ title: "Bot Created Successfully" });
        queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
        setIsCreateOpen(false);
        setNewBot({ name: "", pair: "BTC/USDT", strategy: "grid" });
      }
    });
  };

  const handleToggleStatus = (id: number, currentStatus: string) => {
    const newStatus = currentStatus === "running" ? "stopped" : "running";
    updateBotMutation.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        toast({ title: `Bot ${newStatus}` });
        queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this bot?")) {
      deleteBotMutation.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Bot Deleted" });
          queryClient.invalidateQueries({ queryKey: getGetBotsQueryKey() });
        }
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">Trading Bots</h1>
            <p className="text-muted-foreground mt-1">Manage your active AI trading instances.</p>
          </div>
          
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <BotIcon className="h-4 w-4" /> Create New Bot
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border">
              <DialogHeader>
                <DialogTitle>Configure New Bot</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Bot Name</label>
                  <Input 
                    placeholder="e.g. BTC Scalper Alpha" 
                    value={newBot.name}
                    onChange={(e) => setNewBot({ ...newBot, name: e.target.value })}
                    className="bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Trading Pair</label>
                  <Select value={newBot.pair} onValueChange={(val) => setNewBot({ ...newBot, pair: val })}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select pair" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BTC/USDT">BTC/USDT</SelectItem>
                      <SelectItem value="ETH/USDT">ETH/USDT</SelectItem>
                      <SelectItem value="SOL/USDT">SOL/USDT</SelectItem>
                      <SelectItem value="BNB/USDT">BNB/USDT</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Strategy</label>
                  <Select value={newBot.strategy} onValueChange={(val) => setNewBot({ ...newBot, strategy: val })}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select strategy" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="grid">Grid Trading</SelectItem>
                      <SelectItem value="dca">DCA (Martingale)</SelectItem>
                      <SelectItem value="ml_momentum">ML Momentum</SelectItem>
                      <SelectItem value="scalping">High-Freq Scalping</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button 
                  className="w-full mt-4" 
                  onClick={handleCreateBot}
                  disabled={createBotMutation.isPending}
                >
                  {createBotMutation.isPending ? "Creating..." : "Deploy Bot"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <Card key={i} className="bg-card border-border h-[250px]">
                <CardContent className="p-6 h-full flex flex-col justify-center space-y-4">
                  <div className="h-6 bg-muted animate-pulse rounded w-3/4"></div>
                  <div className="h-10 bg-muted animate-pulse rounded w-full mt-4"></div>
                  <div className="h-10 bg-muted animate-pulse rounded w-full"></div>
                </CardContent>
              </Card>
            ))
          ) : bots && bots.length > 0 ? (
            bots.map((bot) => (
              <Card key={bot.id} className={`bg-card border-border hover-elevate transition-all ${bot.status === 'running' ? 'ring-1 ring-primary/20' : ''}`}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg truncate pr-2">{bot.name}</CardTitle>
                    <div className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      bot.status === 'running' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                    }`}>
                      {bot.status === 'running' && <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span>}
                      {bot.status}
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                    <span className="font-mono text-white font-medium">{bot.pair}</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/50"></span>
                    <span className="capitalize flex items-center gap-1">
                      <Settings2 className="w-3 h-3" /> {bot.strategy.replace('_', ' ')}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="grid grid-cols-2 gap-4 mt-2 p-3 bg-background rounded-lg border border-border">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Total PnL</p>
                      <p className={`font-mono font-bold ${
                        (bot.profitLoss || 0) >= 0 ? 'text-success' : 'text-destructive'
                      }`}>
                        {(bot.profitLoss || 0) >= 0 ? '+' : ''}${(bot.profitLoss || 0).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Trades Executed</p>
                      <p className="font-mono font-bold text-white flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-primary" /> {bot.trades || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex gap-2 pt-0">
                  <Button 
                    variant={bot.status === 'running' ? 'secondary' : 'default'}
                    className="flex-1 gap-2"
                    onClick={() => handleToggleStatus(bot.id, bot.status)}
                    disabled={updateBotMutation.isPending}
                  >
                    {bot.status === 'running' ? (
                      <><Square className="w-4 h-4 fill-current" /> Stop</>
                    ) : (
                      <><Play className="w-4 h-4 fill-current" /> Start</>
                    )}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(bot.id)}
                    disabled={deleteBotMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </CardFooter>
              </Card>
            ))
          ) : (
            <div className="col-span-full py-12 text-center border border-dashed border-border rounded-lg bg-card/50">
              <BotIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium text-white mb-1">No active bots</h3>
              <p className="text-muted-foreground mb-4">Deploy your first AI trading bot to start earning.</p>
              <Button onClick={() => setIsCreateOpen(true)}>Create New Bot</Button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
