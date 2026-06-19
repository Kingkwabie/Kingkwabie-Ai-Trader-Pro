import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, Activity, ShieldCheck, Zap, Bot } from "lucide-react";
import { useEffect, useState } from "react";

export default function Home() {
  const [profits, setProfits] = useState([
    { id: 1, val: "+$82.21", x: 20, y: 30, delay: 0 },
    { id: 2, val: "+$457.58", x: 70, y: 15, delay: 1 },
    { id: 3, val: "+$12.40", x: 80, y: 60, delay: 2 },
    { id: 4, val: "+$1,204.11", x: 15, y: 70, delay: 1.5 },
  ]);

  return (
    <div className="min-h-screen bg-background text-foreground dark overflow-hidden relative">
      {/* Navbar */}
      <header className="absolute top-0 w-full p-6 z-50 flex justify-between items-center max-w-7xl mx-auto left-0 right-0">
        <div className="font-bold text-2xl text-primary tracking-tighter">Kingkwabie Trade Bot Ai</div>
        <div className="flex gap-4">
          <Button variant="ghost" asChild>
            <Link href="/login">Login</Link>
          </Button>
          <Button asChild>
            <Link href="/login">Get Started</Link>
          </Button>
        </div>
      </header>

      {/* Hero */}
      <main className="relative pt-32 pb-16 md:pt-48 md:pb-32 px-6 max-w-7xl mx-auto flex flex-col lg:flex-row items-center gap-12">
        {/* Floating elements */}
        {profits.map(p => (
          <div 
            key={p.id}
            className="absolute text-success font-mono font-bold text-xl animate-pulse pointer-events-none opacity-50"
            style={{ 
              top: `${p.y}%`, 
              left: `${p.x}%`,
              animationDelay: `${p.delay}s`,
              animationDuration: '3s'
            }}
          >
            {p.val}
          </div>
        ))}

        <div className="flex-1 space-y-8 z-10 text-center lg:text-left">
          <div className="inline-block px-4 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-sm font-medium mb-4">
            Next-Generation Algo Trading
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1]">
            AI Trading Algorithm <br/>
            <span className="text-primary">of the Future</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto lg:mx-0">
            Let the bots trade for you. Connect your Binance account and leverage our advanced machine learning models to maximize your crypto gains 24/7.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-4">
            <Button size="lg" className="text-lg h-14 px-8" asChild>
              <Link href="/login">
                Launch the Bot <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex-1 w-full max-w-md relative z-10">
          <div className="aspect-square rounded-full bg-primary/5 absolute inset-0 blur-3xl"></div>
          <div className="relative bg-card border border-border rounded-2xl p-8 shadow-2xl">
            <div className="flex justify-center mb-8">
              <Bot className="w-32 h-32 text-primary" />
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-4 bg-background rounded-lg border border-border">
                <span className="text-muted-foreground font-mono">BTC/USDT</span>
                <span className="text-success font-bold font-mono">LONG Active</span>
              </div>
              <div className="flex justify-between items-center p-4 bg-background rounded-lg border border-border">
                <span className="text-muted-foreground font-mono">ETH/USDT</span>
                <span className="text-primary font-bold font-mono">Analyzing...</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <section className="border-t border-border bg-card/50">
        <div className="max-w-7xl mx-auto px-6 py-24 grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="space-y-4 text-center md:text-left">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto md:mx-0 text-primary">
              <Activity className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold">Real-time Execution</h3>
            <p className="text-muted-foreground">Lightning fast trades directly on your Binance account via secure API keys.</p>
          </div>
          <div className="space-y-4 text-center md:text-left">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto md:mx-0 text-primary">
              <Zap className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold">Automated Strategies</h3>
            <p className="text-muted-foreground">Set it and forget it. Our AI models continuously scan the market for optimal entry and exit points.</p>
          </div>
          <div className="space-y-4 text-center md:text-left">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto md:mx-0 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold">Non-Custodial</h3>
            <p className="text-muted-foreground">We never hold your funds. All trading happens directly in your own exchange wallet.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
