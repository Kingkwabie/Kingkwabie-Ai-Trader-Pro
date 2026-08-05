import { useGetTrades } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRightLeft, TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPair(coin: string | null) {
  if (!coin) return "—";
  // e.g. BTCUSDT => BTC/USDT
  if (coin.endsWith("USDT")) return `${coin.replace("USDT", "")}/USDT`;
  if (coin.endsWith("BTC")) return `${coin.replace("BTC", "")}/BTC`;
  return coin;
}

export default function Trades() {
  const { data: trades, isLoading, refetch, isFetching } = useGetTrades();

  const totalPnl = trades?.reduce((sum, t) => sum + (t.pnl ?? 0), 0) ?? 0;
  const totalTrades = trades?.length ?? 0;
  const buys = trades?.filter((t) => t.side === "BUY").length ?? 0;
  const sells = trades?.filter((t) => t.side === "SELL").length ?? 0;

  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <ArrowRightLeft className="w-6 h-6 text-primary" />
              Trade History
            </h1>
            <p className="text-muted-foreground text-sm mt-1">Every trade your bots have executed</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Trades</p>
              <p className="text-2xl font-bold text-white mt-1 font-mono">{totalTrades}</p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total P&amp;L</p>
              <p className={`text-2xl font-bold mt-1 font-mono ${totalPnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                {totalPnl >= 0 ? "+" : ""}${Math.abs(totalPnl).toFixed(2)}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Buy Orders</p>
              <p className="text-2xl font-bold text-blue-400 mt-1 font-mono">{buys}</p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Sell Orders</p>
              <p className="text-2xl font-bold text-orange-400 mt-1 font-mono">{sells}</p>
            </CardContent>
          </Card>
        </div>

        {/* Trade Table */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-white text-base">All Trades</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : !trades || trades.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                <ArrowRightLeft className="w-10 h-10 text-muted-foreground mb-3 opacity-40" />
                <p className="text-muted-foreground font-medium">No trades yet</p>
                <p className="text-muted-foreground text-sm mt-1">Start a trading bot to see your trade history here</p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="text-left px-4 py-3 font-medium">Pair</th>
                        <th className="text-left px-4 py-3 font-medium">Side</th>
                        <th className="text-right px-4 py-3 font-medium">Amount (USDT)</th>
                        <th className="text-right px-4 py-3 font-medium">Qty Executed</th>
                        <th className="text-right px-4 py-3 font-medium">P&amp;L</th>
                        <th className="text-right px-4 py-3 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {trades.map((trade) => {
                        const pnl = trade.pnl ?? 0;
                        const isBuy = trade.side === "BUY";
                        return (
                          <tr key={trade.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                                  <span className="text-[9px] font-bold text-primary">
                                    {(trade.coin ?? "?").replace("USDT", "").slice(0, 3)}
                                  </span>
                                </div>
                                <span className="font-semibold text-white">{formatPair(trade.coin)}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant="outline"
                                className={`font-semibold text-xs ${
                                  isBuy
                                    ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
                                    : "border-orange-500/50 text-orange-400 bg-orange-500/10"
                                }`}
                              >
                                {trade.side ?? "—"}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-white">
                              ${trade.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                              {trade.executedQty != null
                                ? trade.executedQty.toFixed(6)
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className={`flex items-center justify-end gap-1 font-mono font-semibold ${
                                isBuy ? "text-muted-foreground" : pnl >= 0 ? "text-green-400" : "text-red-400"
                              }`}>
                                {isBuy ? (
                                  <span className="text-xs text-muted-foreground">Cost</span>
                                ) : pnl >= 0 ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                {isBuy
                                  ? `$${Math.abs(pnl).toFixed(2)}`
                                  : `${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right text-muted-foreground text-xs">
                              {formatDate(trade.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-border">
                  {trades.map((trade) => {
                    const pnl = trade.pnl ?? 0;
                    const isBuy = trade.side === "BUY";
                    return (
                      <div key={trade.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{formatPair(trade.coin)}</span>
                            <Badge
                              variant="outline"
                              className={`text-xs font-semibold ${
                                isBuy
                                  ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
                                  : "border-orange-500/50 text-orange-400 bg-orange-500/10"
                              }`}
                            >
                              {trade.side ?? "—"}
                            </Badge>
                          </div>
                          <span className={`font-mono font-bold text-sm ${
                            isBuy ? "text-muted-foreground" : pnl >= 0 ? "text-green-400" : "text-red-400"
                          }`}>
                            {isBuy
                              ? `-$${Math.abs(pnl).toFixed(2)}`
                              : `${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>
                            Amount: <span className="text-white font-mono">
                              ${trade.amount.toFixed(2)}
                            </span>
                          </span>
                          <span>{formatDate(trade.createdAt)}</span>
                        </div>
                        {trade.executedQty != null && (
                          <p className="text-xs text-muted-foreground">
                            Executed: <span className="font-mono text-white">{trade.executedQty.toFixed(6)}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

      </div>
    </AppLayout>
  );
}
