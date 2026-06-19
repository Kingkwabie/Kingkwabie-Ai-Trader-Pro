import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetMe, 
  useGetDashboardSummary, 
  useGetMarkets,
  useGetMarketSentiment
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/app-layout";
import { TradingViewWidget } from "@/components/trading-view-widget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Wallet, ArrowUpRight, ArrowDownRight, Activity, TrendingUp, Bot, ArrowRightLeft } from "lucide-react";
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
  const { data: sentiment } = useGetMarketSentiment();

  if (isUserLoading || isSummaryLoading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </AppLayout>
    );
  }

  const topMarkets = markets?.slice(0, 4) || [];

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              {user ? getGreeting(user.name) : "Dashboard"}
            </h1>
            <p className="text-muted-foreground mt-1">Here is what's happening with your account today.</p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <Button asChild variant="outline" className="flex-1 md:flex-none">
              <Link href="/withdrawals">Withdraw</Link>
            </Button>
            <Button asChild className="flex-1 md:flex-none">
              <Link href="/deposits">Deposit</Link>
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-card border-border hover-elevate transition-all">
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Current Balance</p>
                  <p className="text-3xl font-bold tracking-tight text-white">
                    ${summary?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}
                  </p>
                </div>
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Wallet className="h-5 w-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border hover-elevate transition-all">
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Total PnL</p>
                  <div className="flex items-center gap-2">
                    <p className={`text-3xl font-bold tracking-tight ${Number(summary?.totalPnl) >= 0 ? "text-success" : "text-destructive"}`}>
                      {Number(summary?.totalPnl) >= 0 ? "+" : ""}${summary?.totalPnl?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}
                    </p>
                  </div>
                </div>
                <div className={`p-2 rounded-lg ${Number(summary?.totalPnl) >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border hover-elevate transition-all">
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Active Bots</p>
                  <p className="text-3xl font-bold tracking-tight text-white">{summary?.activeBots || 0}</p>
                </div>
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <Bot className="h-5 w-5 text-blue-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border hover-elevate transition-all">
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Total Trades</p>
                  <p className="text-3xl font-bold tracking-tight text-white">{summary?.totalTrades || 0}</p>
                </div>
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <ArrowRightLeft className="h-5 w-5 text-purple-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Market Overview */}
        <div>
          <div className="flex justify-between items-end mb-4">
            <div>
              <h2 className="text-xl font-bold text-white">Market Overview</h2>
              {sentiment && (
                <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                  Market Sentiment: <strong className="text-primary">{sentiment.label}</strong> ({sentiment.value}/100)
                </p>
              )}
            </div>
            <Button variant="link" asChild className="text-primary">
              <Link href="/markets">View All Markets</Link>
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {isMarketsLoading ? (
              Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
            ) : (
              topMarkets.map(market => (
                <Card key={market.symbol} className="bg-card border-border">
                  <CardContent className="p-4 flex flex-col justify-center h-full">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-white">{market.symbol}</span>
                      <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                        market.changePercent24h >= 0 
                          ? "bg-success/10 text-success" 
                          : "bg-destructive/10 text-destructive"
                      }`}>
                        {market.changePercent24h >= 0 ? "+" : ""}{market.changePercent24h.toFixed(2)}%
                      </span>
                    </div>
                    <span className="text-lg font-mono">${market.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}</span>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Live Charts */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">Live Market Data</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TradingViewWidget symbol="BTCUSDT" />
            <TradingViewWidget symbol="ETHUSDT" />
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
