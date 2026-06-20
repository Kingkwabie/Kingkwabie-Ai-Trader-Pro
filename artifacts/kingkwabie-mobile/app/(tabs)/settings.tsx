import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  Switch,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, token, logout } = useAuth();

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [savingApi, setSavingApi] = useState(false);
  const [notifications, setNotifications] = useState(true);

  async function handleSaveApi() {
    if (!apiKey.trim() || !apiSecret.trim()) {
      Alert.alert("Required", "Enter both API Key and Secret.");
      return;
    }
    setSavingApi(true);
    try {
      const res = await fetch(`https://${domain}/api/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ binanceApiKey: apiKey.trim(), binanceApiSecret: apiSecret.trim() }),
      });
      if (res.ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert("Saved", "Binance API credentials saved.");
        setApiKey("");
        setApiSecret("");
      } else {
        Alert.alert("Error", "Could not save credentials.");
      }
    } catch {
      Alert.alert("Error", "Network error.");
    } finally {
      setSavingApi(false);
    }
  }

  async function handleLogout() {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  }

  const s = styles(colors, insets);

  return (
    <ScrollView
      style={[s.root, { backgroundColor: colors.background }]}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[s.pageTitle, { color: colors.foreground }]}>Settings</Text>

      {/* Profile card */}
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[s.avatar, { backgroundColor: colors.primary }]}>
          <Text style={s.avatarLetter}>{(user?.name || user?.email || "U")[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[s.profileName, { color: colors.foreground }]}>{user?.name || "Trader"}</Text>
          <Text style={[s.profileEmail, { color: colors.mutedForeground }]}>{user?.email}</Text>
          <Text style={[s.profileBalance, { color: colors.primary }]}>
            ${(user?.balance ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </Text>
        </View>
      </View>

      {/* Binance API */}
      <Text style={[s.sectionHeader, { color: colors.mutedForeground }]}>BINANCE API</Text>
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border, gap: 10 }]}>
        <View style={[s.inputWrap, { borderColor: colors.border }]}>
          <Feather name="key" size={14} color={colors.mutedForeground} style={{ marginRight: 8 }} />
          <TextInput
            style={[s.input, { color: colors.foreground }]}
            placeholder="API Key"
            placeholderTextColor={colors.mutedForeground}
            value={apiKey}
            onChangeText={setApiKey}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <View style={[s.inputWrap, { borderColor: colors.border }]}>
          <Feather name="shield" size={14} color={colors.mutedForeground} style={{ marginRight: 8 }} />
          <TextInput
            style={[s.input, { color: colors.foreground }]}
            placeholder="API Secret"
            placeholderTextColor={colors.mutedForeground}
            value={apiSecret}
            onChangeText={setApiSecret}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <TouchableOpacity
          style={[s.saveApiBtn, { backgroundColor: colors.primary }, savingApi && { opacity: 0.7 }]}
          onPress={handleSaveApi}
          disabled={savingApi}
          activeOpacity={0.85}
        >
          {savingApi ? (
            <ActivityIndicator color="#000" size="small" />
          ) : (
            <Text style={[s.saveApiBtnText, { color: colors.primaryForeground }]}>Save Credentials</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Preferences */}
      <Text style={[s.sectionHeader, { color: colors.mutedForeground }]}>PREFERENCES</Text>
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={s.prefRow}>
          <Feather name="bell" size={18} color={colors.primary} />
          <Text style={[s.prefLabel, { color: colors.foreground }]}>Notifications</Text>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: colors.secondary, true: colors.primary + "88" }}
            thumbColor={notifications ? colors.primary : colors.mutedForeground}
          />
        </View>
      </View>

      {/* About */}
      <Text style={[s.sectionHeader, { color: colors.mutedForeground }]}>ABOUT</Text>
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border, gap: 0 }]}>
        {[
          { label: "App Version", value: "1.0.0" },
          { label: "Network", value: "Mainnet" },
          { label: "Platform", value: "Binance" },
        ].map((row, i, arr) => (
          <View
            key={row.label}
            style={[s.aboutRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
          >
            <Text style={[s.aboutLabel, { color: colors.mutedForeground }]}>{row.label}</Text>
            <Text style={[s.aboutVal, { color: colors.foreground }]}>{row.value}</Text>
          </View>
        ))}
      </View>

      {/* Sign out */}
      <TouchableOpacity style={[s.signOutBtn, { borderColor: colors.red }]} onPress={handleLogout} activeOpacity={0.85}>
        <Feather name="log-out" size={16} color={colors.red} />
        <Text style={[s.signOutText, { color: colors.red }]}>Sign Out</Text>
      </TouchableOpacity>

      <Text style={[s.footer, { color: colors.mutedForeground }]}>Kingkwabie Trade Bot Ai © 2025</Text>
    </ScrollView>
  );
}

const styles = (colors: ReturnType<typeof import("@/hooks/useColors").useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
      paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 + 84 : 84) + 24,
    },
    pageTitle: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 20 },
    card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16 },
    avatar: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    avatarLetter: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#000" },
    profileName: { fontSize: 17, fontFamily: "Inter_700Bold" },
    profileEmail: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
    profileBalance: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 4 },
    sectionHeader: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8, marginLeft: 4 },
    inputWrap: { flexDirection: "row", alignItems: "center", borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, height: 44 },
    input: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
    saveApiBtn: { height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    saveApiBtnText: { fontSize: 14, fontFamily: "Inter_700Bold" },
    prefRow: { flexDirection: "row", alignItems: "center" },
    prefLabel: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", marginLeft: 12 },
    aboutRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12 },
    aboutLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
    aboutVal: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    signOutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 50, borderRadius: 12, borderWidth: 1, gap: 8, marginBottom: 16 },
    signOutText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    footer: { textAlign: "center", fontSize: 11, fontFamily: "Inter_400Regular" },
  });
