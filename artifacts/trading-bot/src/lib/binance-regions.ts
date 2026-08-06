/** Binance regional availability data.
 *  Sources: Binance Terms of Use, FCA/MAS/SEC orders, official announcements.
 */

export interface RegionInfo {
  /** "full" = essentially all services blocked. "partial" = some features disabled. "ok" = unrestricted. */
  level: "full" | "partial" | "ok";
  message: string;
  /** Human-readable list of disabled features shown in the UI */
  disabledFeatures?: string[];
}

export const BINANCE_REGIONS: Record<string, RegionInfo> = {
  "United States": {
    level: "partial",
    message:
      "Binance.com is unavailable in the US. Only Binance.US is permitted — it has limited trading pairs and no futures or leverage products.",
    disabledFeatures: ["Futures trading", "Leverage / margin", "Most altcoin pairs"],
  },
  "United Kingdom": {
    level: "partial",
    message:
      "The FCA has restricted Binance in the UK. Futures, margin trading, and leveraged tokens are unavailable.",
    disabledFeatures: ["Futures trading", "Margin trading", "Leveraged tokens"],
  },
  "Canada": {
    level: "full",
    message:
      "Binance has exited the Canadian market following OSC action. New registrations and fiat deposits are not supported.",
    disabledFeatures: ["All Binance services"],
  },
  "Japan": {
    level: "partial",
    message:
      "Binance.com is not FSA-licensed in Japan. A separate entity (Binance Japan) operates with limited pairs. Derivatives are restricted.",
    disabledFeatures: ["Futures trading", "Leverage products"],
  },
  "Singapore": {
    level: "partial",
    message:
      "Binance withdrew from Singapore following a MAS directive. Futures and derivatives are unavailable.",
    disabledFeatures: ["Futures trading", "Derivatives"],
  },
  "Netherlands": {
    level: "full",
    message:
      "Binance does not hold a DNB license in the Netherlands. Most services are unavailable.",
    disabledFeatures: ["All Binance services"],
  },
  "Germany": {
    level: "partial",
    message:
      "BaFin regulations require additional KYC for derivatives and leverage products in Germany.",
    disabledFeatures: ["Futures trading", "Leverage products"],
  },
  "China": {
    level: "full",
    message:
      "All cryptocurrency trading is prohibited in mainland China. Binance services are not available.",
    disabledFeatures: ["All services"],
  },
  "Russia": {
    level: "partial",
    message:
      "Binance has suspended services for EU-sanctioned Russian individuals. Spot trading may be available; fiat on/off-ramps and card services are restricted.",
    disabledFeatures: ["Fiat deposits/withdrawals", "Card services"],
  },
  "Cuba": {
    level: "full",
    message: "US OFAC sanctions apply. Binance services are not available.",
    disabledFeatures: ["All services"],
  },
  "Iran": {
    level: "full",
    message: "US OFAC sanctions apply. Binance services are not available.",
    disabledFeatures: ["All services"],
  },
  "North Korea": {
    level: "full",
    message: "US OFAC sanctions apply. Binance services are not available.",
    disabledFeatures: ["All services"],
  },
  "Syria": {
    level: "full",
    message: "US OFAC sanctions apply. Binance services are not available.",
    disabledFeatures: ["All services"],
  },
  "Malaysia": {
    level: "partial",
    message:
      "Binance is not registered with the SC Malaysia. Derivatives and futures are restricted; spot trading only.",
    disabledFeatures: ["Futures trading", "Derivatives"],
  },
  "Thailand": {
    level: "partial",
    message:
      "Binance Thailand operates under SEC Thailand supervision. Futures may require additional verification.",
    disabledFeatures: [],
  },
  "France": { level: "ok", message: "" },
  "Australia": { level: "ok", message: "" },
  "Brazil": { level: "ok", message: "" },
  "Turkey": { level: "ok", message: "" },
  "South Africa": { level: "ok", message: "" },
  "India": { level: "ok", message: "" },
  "Nigeria": { level: "ok", message: "" },
  "Kenya": { level: "ok", message: "" },
  "Ghana": { level: "ok", message: "" },
  "Egypt": { level: "ok", message: "" },
  "South Korea": { level: "ok", message: "" },
  "Mexico": { level: "ok", message: "" },
  "Argentina": { level: "ok", message: "" },
};

/** Returns region info for a country. Defaults to "ok" if not in the map. */
export function getRegionInfo(country: string): RegionInfo {
  return BINANCE_REGIONS[country] ?? { level: "ok", message: "" };
}
