import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useLogin, useRegister, getGetMeQueryKey } from "@workspace/api-client-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Bot, Search, AlertTriangle, AlertCircle, CheckCircle2, ChevronDown } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { getRegionInfo } from "@/lib/binance-regions";

const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  country: z.string().min(1, "Please select your country"),
});

// ─── Searchable Country Picker ───────────────────────────────────────────────
function CountryPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = COUNTRIES.filter((c) =>
    c.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 50);

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  const select = (c: string) => {
    onChange(c);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => { setOpen((o) => !o); setTimeout(() => inputRef.current?.focus(), 50); }}
        className="w-full h-12 px-3 flex items-center justify-between rounded-md border border-input bg-background text-sm text-foreground hover:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/50 transition-colors"
      >
        <span className={value ? "text-white" : "text-muted-foreground"}>
          {value || "Select your country..."}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-md shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="flex items-center gap-2 px-2 py-1.5 bg-background rounded">
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country..."
                className="flex-1 bg-transparent text-sm text-white placeholder-muted-foreground focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No results</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={() => select(c)}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-primary/10 transition-colors ${
                    c === value ? "text-primary font-medium bg-primary/5" : "text-foreground"
                  }`}
                >
                  {c}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Binance restriction banner ───────────────────────────────────────────────
function RegionWarning({ country }: { country: string }) {
  if (!country) return null;
  const info = getRegionInfo(country);
  if (info.level === "ok") {
    return (
      <div className="flex gap-2 items-start p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>Binance services are fully available in <strong>{country}</strong>.</span>
      </div>
    );
  }
  if (info.level === "partial") {
    return (
      <div className="flex gap-2 items-start p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-300">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold mb-1">Partial restrictions — {country}</p>
          <p className="text-yellow-300/80">{info.message}</p>
          {info.disabledFeatures && info.disabledFeatures.length > 0 && (
            <ul className="mt-1.5 space-y-0.5">
              {info.disabledFeatures.map((f) => (
                <li key={f} className="flex items-center gap-1.5 text-yellow-400/70">
                  <span className="w-1 h-1 rounded-full bg-yellow-400/50 shrink-0" />
                  {f} — <span className="text-yellow-500 font-medium">unavailable</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }
  // full restriction
  return (
    <div className="flex gap-2 items-start p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold mb-1">Binance not available — {country}</p>
        <p className="text-red-300/80">{info.message}</p>
        <p className="mt-1 text-red-400/70">This account will not be able to connect to Binance. You may still use the platform in simulation mode.</p>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const loginMutation = useLogin();
  const registerMutation = useRegister();

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", country: "" },
  });

  const selectedCountry = registerForm.watch("country");

  const handleAuthSuccess = (token: string, country?: string) => {
    localStorage.setItem("authToken", token);
    if (country) localStorage.setItem("userCountry", country);
    queryClient.resetQueries({ queryKey: getGetMeQueryKey() });
    setLocation("/dashboard");
  };

  const onLogin = (values: z.infer<typeof loginSchema>) => {
    loginMutation.mutate({ data: values }, {
      onSuccess: (res) => handleAuthSuccess(res.token, (res as any).user?.country),
      onError: (err: any) => {
        toast({ title: "Login failed", description: err?.data?.error || err.message || "Invalid credentials", variant: "destructive" });
      },
    });
  };

  const onRegister = (values: z.infer<typeof registerSchema>) => {
    const region = getRegionInfo(values.country);
    if (region.level === "full") {
      toast({
        title: "Region not supported",
        description: `Binance services are not available in ${values.country}. You may continue in simulation mode only.`,
        variant: "destructive",
      });
    }
    registerMutation.mutate({ data: values as any }, {
      onSuccess: (res) => handleAuthSuccess(res.token, values.country),
      onError: (err: any) => {
        toast({ title: "Registration failed", description: err?.data?.error || err.message || "Something went wrong", variant: "destructive" });
      },
    });
  };

  const handleOAuthLogin = () => {
    const base = import.meta.env.BASE_URL?.replace(/\/+$/, "") || "";
    window.location.href = `/api/login?returnTo=${encodeURIComponent(base + "/dashboard")}`;
  };

  return (
    <div className="min-h-screen bg-background text-foreground dark flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md space-y-8 relative z-10">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-card border border-border rounded-xl flex items-center justify-center">
              <Bot className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Kingkwabie Trade Bot Ai</h1>
          <p className="text-muted-foreground mt-2">Sign in to your trading terminal</p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-xl space-y-5">
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 text-base font-semibold border-primary/40 hover:border-primary hover:bg-primary/5"
            onClick={handleOAuthLogin}
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/>
            </svg>
            Continue with Replit
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">or use email</span>
            </div>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Sign Up</TabsTrigger>
            </TabsList>

            {/* ── Login tab ── */}
            <TabsContent value="login">
              <Form {...loginForm}>
                <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                  <FormField
                    control={loginForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input placeholder="your@email.com" type="email" {...field} className="bg-background h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={loginForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input placeholder="••••••••" type="password" {...field} className="bg-background h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? "Logging in..." : "Login"}
                  </Button>
                </form>
              </Form>
            </TabsContent>

            {/* ── Register tab ── */}
            <TabsContent value="register">
              <Form {...registerForm}>
                <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                  <FormField
                    control={registerForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} className="bg-background h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={registerForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input placeholder="your@email.com" type="email" {...field} className="bg-background h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={registerForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password (min 6 characters)</FormLabel>
                        <FormControl>
                          <Input placeholder="Create a strong password" type="password" {...field} className="bg-background h-12" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={registerForm.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country / Region</FormLabel>
                        <FormControl>
                          <CountryPicker value={field.value} onChange={field.onChange} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Binance availability preview */}
                  {selectedCountry && <RegionWarning country={selectedCountry} />}

                  <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={registerMutation.isPending}>
                    {registerMutation.isPending ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </Form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
