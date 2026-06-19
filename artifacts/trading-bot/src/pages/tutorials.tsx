import { AppLayout } from "@/components/layout/app-layout";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink, BookOpen, AlertCircle } from "lucide-react";

export default function Tutorials() {
  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Tutorials & Guides</h1>
          <p className="text-muted-foreground mt-1">Learn how to fund your account and manage your trading bots.</p>
        </div>

        <div className="grid gap-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                Binance Account Funding
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1" className="border-border">
                  <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors text-lg">
                    How to Deposit Funds using Binance
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground space-y-4 pt-2">
                    <p>To fund your Kingkwabie Trade Bot account via Binance, follow these exact steps:</p>
                    <ol className="list-decimal list-inside space-y-3 ml-4">
                      <li>Log in to your <strong>Binance account</strong> and navigate to <strong>Wallet &gt; Fiat and Spot</strong>.</li>
                      <li>Click on <strong>Withdraw</strong> at the top of the page.</li>
                      <li>Select the cryptocurrency you want to deposit (e.g., <strong>USDT</strong>).</li>
                      <li>Go to the <a href="/deposits" className="text-primary hover:underline">Deposits page</a> on Kingkwabie Ai, enter your amount, and select the exact same coin and network.</li>
                      <li>Copy the generated <strong>Deposit Address</strong> from our platform.</li>
                      <li>Paste this address into the <strong>Address</strong> field on Binance.</li>
                      <li>Ensure the <strong>Network</strong> selected on Binance matches the one you selected here (e.g., Tron TRC20). <span className="text-destructive font-medium">Mismatched networks will result in lost funds!</span></li>
                      <li>Enter the amount and click <strong>Withdraw</strong>.</li>
                      <li>Complete the Binance security verification to process the transaction.</li>
                    </ol>
                    <div className="bg-primary/10 border border-primary/20 p-4 rounded-lg mt-4 flex gap-3 text-primary-foreground items-start">
                      <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                      <p className="text-sm">Deposits typically take 5-15 minutes to reflect in your Kingkwabie balance, depending on network congestion.</p>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" className="border-border">
                  <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors text-lg">
                    How to Withdraw Funds to Binance
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground space-y-4 pt-2">
                    <p>Ready to take your profits? Here is how to withdraw back to your Binance account:</p>
                    <ol className="list-decimal list-inside space-y-3 ml-4">
                      <li>Log in to your <strong>Binance account</strong> and navigate to <strong>Wallet &gt; Fiat and Spot</strong>.</li>
                      <li>Click on <strong>Deposit</strong>.</li>
                      <li>Select the cryptocurrency you want to receive (e.g., USDT) and choose a network (e.g., TRC20).</li>
                      <li>Copy the <strong>Deposit Address</strong> provided by Binance.</li>
                      <li>Go to the <a href="/withdrawals" className="text-primary hover:underline">Withdrawals page</a> on Kingkwabie Ai.</li>
                      <li>Select the same Coin and Network, and enter the amount you wish to withdraw.</li>
                      <li>Paste your Binance deposit address into the <strong>Withdrawal Address</strong> field.</li>
                      <li>Click <strong>Submit Withdrawal</strong>.</li>
                    </ol>
                  </AccordionContent>
                </AccordionItem>
                
                <AccordionItem value="item-3" className="border-border">
                  <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors text-lg">
                    Which Network Should I Choose?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground space-y-4 pt-2">
                    <p>Choosing the right network is critical for speed and keeping fees low:</p>
                    <ul className="space-y-3">
                      <li className="bg-background p-3 rounded border border-border">
                        <strong className="text-white block mb-1">TRC20 (Tron) - Recommended for USDT</strong>
                        Very low fees (usually ~1 USDT) and extremely fast (under 3 minutes).
                      </li>
                      <li className="bg-background p-3 rounded border border-border">
                        <strong className="text-white block mb-1">BEP20 (BNB Smart Chain)</strong>
                        Very low fees and fast. Good alternative to TRC20.
                      </li>
                      <li className="bg-background p-3 rounded border border-border">
                        <strong className="text-white block mb-1">ERC20 (Ethereum)</strong>
                        High security but very high fees (can be $5-$20+). Not recommended for small amounts.
                      </li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white mb-1">Need a Binance account?</h3>
                <p className="text-muted-foreground text-sm">Create one today to easily fund your Kingkwabie trading bots.</p>
              </div>
              <a 
                href="https://www.binance.com/en/register" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-10 px-4 py-2 shrink-0 whitespace-nowrap gap-2"
              >
                Register on Binance <ExternalLink className="w-4 h-4" />
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
