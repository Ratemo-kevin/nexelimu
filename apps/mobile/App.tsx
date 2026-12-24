import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, BackHandler, ScrollView } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { WebView } from "react-native-webview";
import { initOfflineTables, getCachedBundle, saveCachedBundle, enqueueOfflineMutation, getOutboxCount, flushOutboxToServer } from "./src/offlineDb";

const WEB_URL = "https://" + ["nexelimu-pqnz", "vercel", "app"].join(".") + "/login";
const API_URL = "https://" + ["nexelimu-pqnz", "vercel", "app"].join(".");

type Bundle = { school: { id: string; name: string; slug: string }; schoolStreams: Array<{ id: string; gradeLevel: string; streamName: string }>; schoolStudents: Array<{ id: string; admissionNumber: string; firstName: string; lastName: string; streamId: string | null }> };

export default function App() {
  const webRef = useRef<WebView>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [queued, setQueued] = useState(0);
  const [status, setStatus] = useState("Ready");

  useEffect(() => {
    initOfflineTables();
    const cached = getCachedBundle<Bundle>("alliance-high");
    if (cached) setBundle(cached);
    setQueued(getOutboxCount());

    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!offlineMode && canGoBack && webRef.current) {
        webRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack, offlineMode]);

  async function syncOffline() {
    try {
      setStatus("Syncing...");
      const slug = bundle?.school.slug || "alliance-high";
      if (bundle?.school.id) {
        await flushOutboxToServer(API_URL, bundle.school.id);
        setQueued(getOutboxCount());
      }
      const res = await fetch(`${API_URL}/api/mobile/sync?slug=${encodeURIComponent(slug)}`);
      const fresh = (await res.json()) as Bundle;
      saveCachedBundle(slug, fresh);
      setBundle(fresh);
      setStatus(`✓ Cached ${fresh.schoolStudents.length} learners`);
    } catch {
      setStatus("⚠ Offline — Using local SQLite cache");
    }
  }

  function queueRollCall() {
    if (!bundle?.schoolStreams[0]) return;
    const st = bundle.schoolStreams[0];
    const dt = new Date().toISOString().slice(0, 10);
    const entries = bundle.schoolStudents.filter((s) => s.streamId === st.id).map((s) => ({ studentId: s.id, status: "PRESENT", clientUpdatedAt: new Date().toISOString() }));
    enqueueOfflineMutation(bundle.school.id, "ROLL_CALL", { streamId: st.id, attendanceDate: dt, sessionType: "MORNING", clientSyncId: `mob_${st.id}_${dt}_${Date.now()}`, entries });
    setQueued(getOutboxCount());
    setStatus("Saved offline — Tap Sync when online");
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "bottom"]} style={s.container}>
        <StatusBar style="light" />
        <View style={s.bar}>
          <Text style={s.brand}>NEXELIMU OS</Text>
          <View style={s.actions}>
            {!offlineMode && (
              <TouchableOpacity onPress={() => webRef.current?.reload()} style={s.pill}>
                <Text style={s.pillTxt}>↻ Refresh</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setOfflineMode(!offlineMode)} style={[s.pill, offlineMode && s.pillActive]}>
              <Text style={s.pillTxt}>{offlineMode ? "🌐 Full Web App" : "📡 Offline Roll Call"}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {!offlineMode ? (
          <WebView
            ref={webRef}
            source={{ uri: WEB_URL }}
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            domStorageEnabled
            javaScriptEnabled
            allowFileAccess
            onNavigationStateChange={(nav) => setCanGoBack(nav.canGoBack)}
            onError={() => setOfflineMode(true)}
          />
        ) : (
          <ScrollView contentContainerStyle={s.offlineBox}>
            <Text style={s.h1}>Offline Field Mode</Text>
            <Text style={s.sub}>{status} • Outbox: {queued}</Text>
            <TouchableOpacity onPress={syncOffline} style={s.btnGreen}><Text style={s.btnGreenTxt}>↻ Pull School Cache &amp; Flush Outbox</Text></TouchableOpacity>
            <TouchableOpacity onPress={queueRollCall} style={s.btnIndigo}><Text style={s.btnIndigoTxt}>✓ Mark First Stream Present (Offline)</Text></TouchableOpacity>
            {bundle?.schoolStudents.map((st) => <Text key={st.id} style={s.item}>• {st.admissionNumber} — {st.firstName} {st.lastName}</Text>)}
          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#020617" },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "#0f172a", borderBottomWidth: 1, borderBottomColor: "#1e293b" },
  brand: { color: "#10b981", fontWeight: "900", fontSize: 12, letterSpacing: 1 },
  actions: { flexDirection: "row", gap: 8 },
  pill: { backgroundColor: "#020617", borderWidth: 1, borderColor: "#334155", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  pillActive: { borderColor: "#10b981" },
  pillTxt: { color: "#f8fafc", fontSize: 11, fontWeight: "700" },
  offlineBox: { padding: 18, gap: 12 },
  h1: { color: "#f8fafc", fontSize: 20, fontWeight: "800" },
  sub: { color: "#94a3b8", fontSize: 12 },
  btnGreen: { backgroundColor: "#10b981", padding: 13, borderRadius: 12, alignItems: "center" },
  btnGreenTxt: { color: "#020617", fontWeight: "800", fontSize: 13 },
  btnIndigo: { backgroundColor: "#6366f1", padding: 13, borderRadius: 12, alignItems: "center" },
  btnIndigoTxt: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
  item: { color: "#cbd5e1", fontSize: 13 },
});
