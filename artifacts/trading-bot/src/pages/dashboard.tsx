import {
  useGetMe,
  useGetDashboardSummary,
  useGetMarkets,
  useGetMarketSentiment
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { TradingViewWidget } from "@/components/trading-view-widget";
import { SentimentGauge } from "@/components/sentiment-gauge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Wallet, TrendingUp, Bot, ArrowRightLeft, ArrowDownToLine, ArrowUpFromLine, BarChart2, Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function getGreeting(name: string) {
  const hour = new Date().getHours();
  if (hour < 12) return `Good Morning, ${name}`;
  if (hour < 18) return `Good Afternoon, ${name}`;
  return `Good Evening, ${name}`;
}

export default function Dashboard() {
  const { data: user, isLoading: isUserLoading } = useGetMe();
  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary();
  const { data: markets, isLoading: isMarketsLoading } = useGetMarkets();
  const { data: sentiment, isLoading: isSentimentLoading } = useGetMarketSentiment();

  if (isUserLoading || isSummaryLoading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
          </div>
        </div>
      </AppLayout>
    );
  }

  const topMarkets = markets?.slice(0, 4) || [];

  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {user ? getGreeting(user.name) : "Dashboard"}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">Current Balance</p>
            <p className="text-3xl font-bold text-white font-mono">
              ${summary?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "0.00"}
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button asChild className="flex-1 sm:flex-none gap-2 bg-primary text-black font-semibold" data-testid="button-deposit">
              <Link href="/deposits"><ArrowDownToLine className="w-4 h-4" /> Deposit</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1 sm:flex-none gap-2" data-testid="button-withdraw">
              <Link href="/withdrawals"><ArrowUpFromLine className="w-4 h-4" /> Withdraw</Link>
            </Button>
            <Button asChild variant="secondary" className="flex-1 sm:flex-none gap-2" data-testid="button-trade">
              <Link href="/bots"><BarChart2 className="w-4 h-4" /> Trade</Link>
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Deposited</p>
                  <p className="text-xl font-bold text-white mt-1 font-mono">
                    ${summary?.totalDeposited?.toLocaleString(undefined, { minimumFractionDigits: 2 }) ?? "0.00"}
                  </p>
                </div>
                <div className="p-2 bg-primary/10 rounded-lg"><Wallet className="h-4 w-4 text-primary" /></div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total PnL</p>
                  <p className={`text-xl font-bold mt-1 font-mono ${Number(summary?.totalPnl) >= 0 ? "text-green-400" : "text-red-400"}`}>
                    {Number(summary?.totalPnl) >= 0 ? "+" : ""}${Math.abs(summary?.totalPnl ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className={`p-2 rounded-lg ${Number(summary?.totalPnl) >= 0 ? "bg-green-500/10" : "bg-red-500/10"}`}>
                  <TrendingUp className={`h-4 w-4 ${Number(summary?.totalPnl) >= 0 ? "text-green-400" : "text-red-400"}`} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Active Bots</p>
                  <p className="text-xl font-bold text-white mt-1 font-mono">{summary?.activeBots ?? 0}</p>
                </div>
                <div className="p-2 bg-blue-500/10 rounded-lg"><Bot className="h-4 w-4 text-blue-400" /></div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Trades</p>
                  <p className="text-xl font-bold text-white mt-1 font-mono">{summary?.totalTrades ?? 0}</p>
                </div>
                <div className="p-2 bg-purple-500/10 rounded-lg"><ArrowRightLeft className="h-4 w-4 text-purple-400" /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Market Overview + Sentiment side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Market Overview — takes 2/3 */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" /> Market Overview
              </h2>
              <Button variant="link" asChild className="text-primary text-sm p-0 h-auto">
                <Link href="/markets">View More →</Link>
              </Button>
            </div>

            <Card className="bg-card border-border">
              <CardContent className="p-0">
                {isMarketsLoading ? (
                  <div className="p-4 space-y-3">
                    {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {topMarkets.map((market) => (
                      <div key={market.symbol} className="flex items-center justify-between px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-[10px] font-bold text-primary">{market.symbol.slice(0, 2)}</span>
                          </div>
                          <div>
                            <p className="font-semibold text-white text-sm">{market.name}</p>
                            <p className="text-xs text-muted-foreground">{market.symbol}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-white text-sm">
                            ${market.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: market.price < 1 ? 4 : 2 })}
                          </p>
                          <p className={`text-xs font-semibold ${market.changePercent24h >= 0 ? "text-green-400" : "text-red-400"}`}>
                            {market.changePercent24h >= 0 ? "+" : ""}{market.changePercent24h.toFixed(2)}%
                            {market.changePercent24h >= 0 ? " ▲" : " ▼"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Market Sentiment Gauge — takes 1/3 */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-white">Market Sentiment</h2>
            <Card className="bg-card border-border">
              <CardContent className="p-5 flex flex-col items-center">
                {isSentimentLoading || !sentiment ? (
                  <div className="flex flex-col items-center gap-4 py-6">
                    <Skeleton className="w-48 h-24 rounded-full" />
                    <Skeleton className="w-24 h-8" />
                    <Skeleton className="w-32 h-4" />
                  </div>
                ) : (
                  <SentimentGauge
                    value={sentiment.value}
                    label={sentiment.label}
                    updatedAt={sentiment.updatedAt}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Live Market Data — TradingView charts */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-white">Live Market Data</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {["BTCUSDT", "ETHUSDT", "SOLUSDT"].map((sym) => (
              <div key={sym} className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-4 py-2 border-b border-border flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-xs font-semibold text-muted-foreground">{sym.replace("USDT", "/USDT")} · Live</span>
                </div>
                <TradingViewWidget symbol={sym} />
              </div>
            ))}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
