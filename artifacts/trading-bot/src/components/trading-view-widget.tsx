export function TradingViewWidget({ symbol }: { symbol: string }) {
  return (
    <div className="w-full h-[400px] rounded-lg overflow-hidden border border-border bg-card">
      <iframe
        src={`https://s.tradingview.com/widgetembed/?symbol=BINANCE:${symbol}&interval=30&theme=dark&style=1`}
        width="100%"
        height="100%"
        frameBorder="0"
        allowFullScreen
        title={`${symbol} TradingView Chart`}
      />
    </div>
  );
}
