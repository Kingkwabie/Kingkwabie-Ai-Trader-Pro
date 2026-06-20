import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";

interface MarketTicker {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  changePercent24h: number;
  volume24h?: number;
}

export default function MarketsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const { data: markets, isLoading, refetch, isRefetching } = useQuery<MarketTicker[]>({
    queryKey: ["markets-full"],
    queryFn: async () => {
      const res = await fetch(`https://${domain}/api/markets`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return res.json();
    },
    refetchInterval: 15_000,
  });

  const { data: sentiment } = useQuery({
    queryKey: ["sentiment"],
    queryFn: async () => {
      const res = await fetch(`https://${domain}/api/markets/sentiment`);
      return res.json();
    },
    refetchInterval: 60_000,
  });

  const s = styles(colors, insets);

  return (
    <ScrollView
      style={[s.root, { backgroundColor: colors.background }]}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[s.pageTitle, { color: colors.foreground }]}>Live Markets</Text>

      {/* Sentiment */}
      {sentiment && (
        <View style={[s.sentimentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[s.sentLabel, { color: colors.mutedForeground }]}>FEAR & GREED INDEX</Text>
          <View style={s.sentRow}>
            <View style={[s.sentMeter, { backgroundColor: colors.secondary }]}>
              <View style={[s.sentFill, { width: `${sentiment.value}%` as any, backgroundColor: getSentimentColor(sentiment.value, colors) }]} />
            </View>
            <Text style={[s.sentValue, { color: getSentimentColor(sentiment.value, colors) }]}>
              {sentiment.value} — {sentiment.label}
            </Text>
          </View>
        </View>
      )}

      {/* Column headers */}
      <View style={s.colHeader}>
        <Text style={[s.colText, { color: colors.mutedForeground, flex: 2 }]}>Pair</Text>
        <Text style={[s.colText, { color: colors.mutedForeground, flex: 1, textAlign: "right" }]}>Price</Text>
        <Text style={[s.colText, { color: colors.mutedForeground, flex: 1, textAlign: "right" }]}>24h</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : Array.isArray(markets) && markets.length > 0 ? (
        markets.map((m) => (
          <View key={m.symbol} style={[s.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[s.iconWrap, { backgroundColor: colors.secondary }]}>
              <Text style={[s.iconText, { color: colors.primary }]}>
                {m.symbol.replace("USDT", "").slice(0, 3)}
              </Text>
            </View>
            <View style={{ flex: 2, marginLeft: 10 }}>
              <Text style={[s.coinName, { color: colors.foreground }]}>{m.name}</Text>
              <Text style={[s.coinSym, { color: colors.mutedForeground }]}>{m.symbol}</Text>
            </View>
            <Text style={[s.price, { color: colors.foreground, flex: 1, textAlign: "right" }]}>
              ${Number(m.price).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
            <View style={[s.changeBadge, { backgroundColor: m.changePercent24h >= 0 ? colors.green + "22" : colors.red + "22", marginLeft: 8 }]}>
              <Text style={{ color: m.changePercent24h >= 0 ? colors.green : colors.red, fontSize: 12, fontFamily: "Inter_600SemiBold" }}>
                {m.changePercent24h >= 0 ? "+" : ""}{m.changePercent24h.toFixed(2)}%
              </Text>
            </View>
          </View>
        ))
      ) : (
        <View style={s.empty}>
          <Text style={[s.emptyText, { color: colors.mutedForeground }]}>No market data available</Text>
        </View>
      )}
    </ScrollView>
  );
}

function getSentimentColor(value: number, colors: ReturnType<typeof import("@/hooks/useColors").useColors>) {
  if (value <= 25) return colors.red;
  if (value <= 45) return "#FF8C00";
  if (value <= 55) return colors.warning;
  if (value <= 75) return "#90EE90";
  return colors.green;
}

const styles = (colors: ReturnType<typeof import("@/hooks/useColors").useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
      paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 + 84 : 84) + 16,
    },
    pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 16 },
    sentimentCard: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16 },
    sentLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 10 },
    sentRow: { gap: 8 },
    sentMeter: { height: 6, borderRadius: 3, overflow: "hidden" },
    sentFill: { height: "100%", borderRadius: 3 },
    sentValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 4 },
    colHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, marginBottom: 6 },
    colText: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5, textTransform: "uppercase" },
    row: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 8 },
    iconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    iconText: { fontSize: 11, fontFamily: "Inter_700Bold" },
    coinName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    coinSym: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
    price: { fontSize: 13, fontFamily: "Inter_700Bold" },
    changeBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
    empty: { alignItems: "center", paddingTop: 60 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  });
