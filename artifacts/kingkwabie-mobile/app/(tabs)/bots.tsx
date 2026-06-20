import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";

interface Bot {
  id: number;
  name: string;
  pair: string;
  strategy: string;
  status: string;
  profitLoss?: number;
  trades?: number;
}

function authFetch(url: string, token: string | null, opts?: RequestInit) {
  return fetch(url, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts?.headers ?? {}),
    },
  });
}

export default function BotsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const qc = useQueryClient();

  const [passkey, setPasskey] = useState("");
  const [activating, setActivating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBot, setNewBot] = useState({ name: "", pair: "BTCUSDT", strategy: "dca" });

  const { data: activation, isLoading: loadingActivation } = useQuery({
    queryKey: ["bot-activation"],
    queryFn: async () => {
      const res = await authFetch(`https://${domain}/api/bots/activation-status`, token);
      return res.json();
    },
    enabled: !!token,
  });

  const { data: bots, isLoading: loadingBots, refetch, isRefetching } = useQuery<Bot[]>({
    queryKey: ["bots-mobile"],
    queryFn: async () => {
      const res = await authFetch(`https://${domain}/api/bots`, token);
      return res.json();
    },
    enabled: !!token && activation?.activated === true,
    refetchInterval: 30_000,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await authFetch(`https://${domain}/api/bots/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bots-mobile"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`https://${domain}/api/bots/${id}`, token, { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bots-mobile"] }),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`https://${domain}/api/bots`, token, {
        method: "POST",
        body: JSON.stringify(newBot),
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bots-mobile"] });
      setShowCreateModal(false);
      setNewBot({ name: "", pair: "BTCUSDT", strategy: "dca" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  async function handleActivate() {
    if (!passkey.trim()) {
      Alert.alert("Required", "Enter the bot passkey.");
      return;
    }
    setActivating(true);
    try {
      const res = await authFetch(`https://${domain}/api/bots/activate`, token, {
        method: "POST",
        body: JSON.stringify({ passkey: passkey.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        qc.invalidateQueries({ queryKey: ["bot-activation"] });
        qc.invalidateQueries({ queryKey: ["bots-mobile"] });
        setPasskey("");
      } else {
        Alert.alert("Invalid Passkey", data.error ?? "Incorrect passkey.");
      }
    } catch {
      Alert.alert("Error", "Network error.");
    } finally {
      setActivating(false);
    }
  }

  const s = styles(colors, insets);

  if (loadingActivation) {
    return (
      <View style={[s.root, s.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!activation?.activated) {
    return (
      <View style={[s.root, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={[s.content, s.center]}>
          <View style={[s.lockIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="lock" size={40} color={colors.primary} />
          </View>
          <Text style={[s.lockTitle, { color: colors.foreground }]}>Bot Activation Required</Text>
          <Text style={[s.lockSub, { color: colors.mutedForeground }]}>
            Enter your exclusive passkey to unlock AI trading bots.
          </Text>
          <View style={[s.passkeyInput, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="key" size={16} color={colors.mutedForeground} style={{ marginRight: 10 }} />
            <TextInput
              style={[s.passkeyText, { color: colors.foreground }]}
              placeholder="Enter passkey…"
              placeholderTextColor={colors.mutedForeground}
              value={passkey}
              onChangeText={setPasskey}
              autoCapitalize="characters"
              autoCorrect={false}
            />
          </View>
          <TouchableOpacity
            style={[s.activateBtn, { backgroundColor: colors.primary }, activating && { opacity: 0.7 }]}
            onPress={handleActivate}
            disabled={activating}
            activeOpacity={0.85}
          >
            {activating ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={[s.activateBtnText, { color: colors.primaryForeground }]}>ACTIVATE BOTS</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  const PAIRS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "LTCUSDT", "BNBUSDT", "XRPUSDT"];
  const STRATEGIES = ["dca", "grid", "macd", "rsi", "scalping"];

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Activated header */}
        <View style={s.headerRow}>
          <View>
            <Text style={[s.pageTitle, { color: colors.foreground }]}>Trading Bots</Text>
            <View style={s.activatedBadge}>
              <Feather name="check-circle" size={12} color={colors.primary} />
              <Text style={[s.activatedText, { color: colors.primary }]}> ACTIVATED</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[s.createBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowCreateModal(true)}
            activeOpacity={0.85}
          >
            <Feather name="plus" size={20} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Create form */}
        {showCreateModal && (
          <View style={[s.createCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <Text style={[s.createTitle, { color: colors.foreground }]}>New Bot</Text>
            <TextInput
              style={[s.createInput, { color: colors.foreground, borderColor: colors.border }]}
              placeholder="Bot name"
              placeholderTextColor={colors.mutedForeground}
              value={newBot.name}
              onChangeText={(v) => setNewBot((p) => ({ ...p, name: v }))}
            />
            <Text style={[s.inputLabel, { color: colors.mutedForeground }]}>Trading Pair</Text>
            <View style={s.chipRow}>
              {PAIRS.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[s.chip, { borderColor: newBot.pair === p ? colors.primary : colors.border, backgroundColor: newBot.pair === p ? colors.primary + "22" : "transparent" }]}
                  onPress={() => setNewBot((prev) => ({ ...prev, pair: p }))}
                >
                  <Text style={{ color: newBot.pair === p ? colors.primary : colors.mutedForeground, fontSize: 11, fontFamily: "Inter_600SemiBold" }}>
                    {p.replace("USDT", "")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[s.inputLabel, { color: colors.mutedForeground }]}>Strategy</Text>
            <View style={s.chipRow}>
              {STRATEGIES.map((str) => (
                <TouchableOpacity
                  key={str}
                  style={[s.chip, { borderColor: newBot.strategy === str ? colors.primary : colors.border, backgroundColor: newBot.strategy === str ? colors.primary + "22" : "transparent" }]}
                  onPress={() => setNewBot((prev) => ({ ...prev, strategy: str }))}
                >
                  <Text style={{ color: newBot.strategy === str ? colors.primary : colors.mutedForeground, fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase" }}>
                    {str}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={s.createActions}>
              <TouchableOpacity style={[s.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowCreateModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_600SemiBold" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.saveBtn, { backgroundColor: colors.primary }, createMutation.isPending && { opacity: 0.7 }]}
                onPress={() => createMutation.mutate()}
                disabled={createMutation.isPending || !newBot.name.trim()}
              >
                {createMutation.isPending ? (
                  <ActivityIndicator color="#000" size="small" />
                ) : (
                  <Text style={{ color: "#000", fontFamily: "Inter_700Bold" }}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {loadingBots ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : Array.isArray(bots) && bots.length > 0 ? (
          bots.map((bot) => (
            <View key={bot.id} style={[s.botCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={s.botTopRow}>
                <View style={[s.statusDot, { backgroundColor: bot.status === "running" ? colors.green : colors.mutedForeground }]} />
                <Text style={[s.botName, { color: colors.foreground }]}>{bot.name}</Text>
                <TouchableOpacity
                  style={[s.toggleBtn, { backgroundColor: bot.status === "running" ? colors.red + "22" : colors.green + "22" }]}
                  onPress={() => toggleMutation.mutate({ id: bot.id, status: bot.status === "running" ? "stopped" : "running" })}
                  activeOpacity={0.8}
                >
                  <Feather name={bot.status === "running" ? "pause" : "play"} size={14} color={bot.status === "running" ? colors.red : colors.green} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.deleteBtn]}
                  onPress={() =>
                    Alert.alert("Delete Bot", `Delete "${bot.name}"?`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(bot.id) },
                    ])
                  }
                  activeOpacity={0.8}
                >
                  <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
              <View style={s.botMeta}>
                <View style={[s.metaChip, { backgroundColor: colors.secondary }]}>
                  <Text style={[s.metaText, { color: colors.mutedForeground }]}>{bot.pair}</Text>
                </View>
                <View style={[s.metaChip, { backgroundColor: colors.secondary }]}>
                  <Text style={[s.metaText, { color: colors.mutedForeground }]}>{bot.strategy.toUpperCase()}</Text>
                </View>
                <Text style={[s.statusLabel, { color: bot.status === "running" ? colors.green : colors.mutedForeground }]}>
                  {bot.status.toUpperCase()}
                </Text>
              </View>
              <View style={s.botStats}>
                <View>
                  <Text style={[s.botStatLabel, { color: colors.mutedForeground }]}>P&L</Text>
                  <Text style={[s.botStatVal, { color: (bot.profitLoss ?? 0) >= 0 ? colors.green : colors.red }]}>
                    {(bot.profitLoss ?? 0) >= 0 ? "+" : ""}${Math.abs(bot.profitLoss ?? 0).toFixed(2)}
                  </Text>
                </View>
                <View>
                  <Text style={[s.botStatLabel, { color: colors.mutedForeground }]}>Trades</Text>
                  <Text style={[s.botStatVal, { color: colors.foreground }]}>{bot.trades ?? 0}</Text>
                </View>
              </View>
            </View>
          ))
        ) : (
          <View style={s.empty}>
            <Feather name="cpu" size={40} color={colors.mutedForeground} style={{ marginBottom: 12 }} />
            <Text style={[s.emptyText, { color: colors.mutedForeground }]}>No bots yet</Text>
            <Text style={[s.emptySub, { color: colors.mutedForeground }]}>Tap + to create your first trading bot</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = (colors: ReturnType<typeof import("@/hooks/useColors").useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    root: { flex: 1 },
    center: { alignItems: "center", justifyContent: "center" },
    content: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
      paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 + 84 : 84) + 16,
      flexGrow: 1,
    },
    lockIcon: { width: 90, height: 90, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, marginBottom: 24 },
    lockTitle: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 8, textAlign: "center" },
    lockSub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 28, paddingHorizontal: 20 },
    passkeyInput: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, height: 52, width: "100%", marginBottom: 16 },
    passkeyText: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", letterSpacing: 2 },
    activateBtn: { width: "100%", height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    activateBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
    pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
    activatedBadge: { flexDirection: "row", alignItems: "center", marginTop: 4 },
    activatedText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
    createBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    createCard: { borderRadius: 14, borderWidth: 1.5, padding: 16, marginBottom: 16 },
    createTitle: { fontSize: 17, fontFamily: "Inter_700Bold", marginBottom: 12 },
    createInput: { height: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, marginBottom: 12, fontFamily: "Inter_400Regular", fontSize: 14 },
    inputLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 14 },
    chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
    createActions: { flexDirection: "row", gap: 10, marginTop: 4 },
    cancelBtn: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    saveBtn: { flex: 1, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    botCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
    botTopRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
    statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
    botName: { flex: 1, fontSize: 15, fontFamily: "Inter_600SemiBold" },
    toggleBtn: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", marginRight: 6 },
    deleteBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
    botMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
    metaChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    metaText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
    statusLabel: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
    botStats: { flexDirection: "row", gap: 24, borderTopWidth: 1, borderTopColor: "#2A2A2A", paddingTop: 10 },
    botStatLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 1 },
    botStatVal: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 2 },
    empty: { alignItems: "center", paddingTop: 60 },
    emptyText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4, textAlign: "center" },
  });
