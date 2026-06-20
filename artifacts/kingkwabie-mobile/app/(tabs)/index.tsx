import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { StatCard } from "@/components/StatCard";

const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";

function authFetch(url: string, token: string | null) {
  return fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).then((r) => r.json());
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();

  const { data: summary, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => authFetch(`https://${domain}/api/dashboard/summary`, token),
    enabled: !!token,
    refetchInterval: 30_000,
  });

  const { data: markets } = useQuery({
    queryKey: ["markets-mobile"],
    queryFn: () => authFetch(`https://${domain}/api/markets`, token),
    refetchInterval: 20_000,
  });

  const fmt = (n?: number, prefix = "$") =>
    n == null ? "—" : `${prefix}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const pnlColor = (summary?.totalPnl ?? 0) >= 0 ? colors.green : colors.red;

  const s = styles(colors, insets);

  return (
    <ScrollView
      style={[s.root, { backgroundColor: colors.background }]}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={[s.greeting, { color: colors.mutedForeground }]}>Welcome back,</Text>
          <Text style={[s.name, { color: colors.foreground }]}>{user?.name || user?.email || "Trader"}</Text>
        </View>
        <View style={[s.badge, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
          <View style={[s.dot, { backgroundColor: colors.primary }]} />
          <Text style={[s.badgeText, { color: colors.primary }]}>LIVE</Text>
        </View>
      </View>

      {/* Balance Card */}
      <View style={[s.balanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[s.balLabel, { color: colors.mutedForeground }]}>TOTAL BALANCE</Text>
        <Text style={[s.balValue, { color: colors.foreground }]}>
          {isLoading ? "Loading..." : fmt(summary?.balance ?? user?.balance)}
        </Text>
        <View style={s.balRow}>
          <View style={s.balItem}>
            <Feather name="arrow-down-circle" size={14} color={colors.green} />
            <Text style={[s.balItemLabel, { color: colors.mutedForeground }]}>  Deposited</Text>
            <Text style={[s.balItemVal, { color: colors.green }]}>{fmt(summary?.totalDeposited, "+$")}</Text>
          </View>
          <View style={[s.divider, { backgroundColor: colors.border }]} />
          <View style={s.balItem}>
            <Feather name="arrow-up-circle" size={14} color={colors.red} />
            <Text style={[s.balItemLabel, { color: colors.mutedForeground }]}>  Withdrawn</Text>
            <Text style={[s.balItemVal, { color: colors.red }]}>{fmt(summary?.totalWithdrawn)}</Text>
          </View>
        </View>
      </View>

      {/* Stats row */}
      <View style={s.statsRow}>
        <StatCard
          label="Total P&L"
          value={`${(summary?.totalPnl ?? 0) >= 0 ? "+" : ""}${fmt(summary?.totalPnl)}`}
          valueColor={pnlColor}
          borderColor={pnlColor}
        />
        <View style={{ width: 10 }} />
        <StatCard label="Active Bots" value={`${summary?.activeBots ?? 0}`} valueColor={colors.primary} borderColor={colors.primary} />
      </View>
      <View style={[s.statsRow, { marginTop: 10 }]}>
        <StatCard label="Total Trades" value={`${summary?.totalTrades ?? 0}`} borderColor={colors.border} />
      </View>

      {/* Market Preview */}
      {Array.isArray(markets) && markets.length > 0 && (
        <>
          <Text style={[s.sectionTitle, { color: colors.foreground }]}>Live Markets</Text>
          {markets.slice(0, 4).map((m: { symbol: string; name: string; price: number; changePercent24h: number }) => (
            <View key={m.symbol} style={[s.marketRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[s.marketIcon, { backgroundColor: colors.secondary }]}>
                <Text style={[s.marketIconText, { color: colors.primary }]}>{m.symbol.replace("USDT", "").slice(0, 3)}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[s.marketName, { color: colors.foreground }]}>{m.name}</Text>
                <Text style={[s.marketSym, { color: colors.mutedForeground }]}>{m.symbol}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[s.marketPrice, { color: colors.foreground }]}>
                  ${Number(m.price).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Text>
                <Text style={{ color: m.changePercent24h >= 0 ? colors.green : colors.red, fontSize: 12, fontFamily: "Inter_600SemiBold" }}>
                  {m.changePercent24h >= 0 ? "+" : ""}{m.changePercent24h.toFixed(2)}%
                </Text>
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = (colors: ReturnType<typeof import("@/hooks/useColors").useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
      paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 + 84 : 84) + 16,
    },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    greeting: { fontSize: 13, fontFamily: "Inter_400Regular" },
    name: { fontSize: 20, fontFamily: "Inter_700Bold" },
    badge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
    dot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
    badgeText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
    balanceCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 20,
      marginBottom: 16,
    },
    balLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 },
    balValue: { fontSize: 36, fontFamily: "Inter_700Bold", marginBottom: 16 },
    balRow: { flexDirection: "row", alignItems: "center" },
    balItem: { flex: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
    balItemLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
    balItemVal: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginLeft: 4 },
    divider: { width: 1, height: 24, marginHorizontal: 12 },
    statsRow: { flexDirection: "row" },
    sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 24, marginBottom: 12 },
    marketRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 8 },
    marketIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    marketIconText: { fontSize: 11, fontFamily: "Inter_700Bold" },
    marketName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
    marketSym: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
    marketPrice: { fontSize: 14, fontFamily: "Inter_700Bold" },
  });
