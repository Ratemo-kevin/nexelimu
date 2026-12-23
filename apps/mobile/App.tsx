import React, { useEffect, useState } from "react";
import { SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  initOfflineTables,
  saveCachedBundle,
  getCachedBundle,
  enqueueOfflineMutation,
  getOutboxCount,
  flushOutboxToServer,
} from "./src/offlineDb";

type Bundle = {
  school: { id: string; name: string; slug: string; county: string };
  schoolStreams: Array<{ id: string; gradeLevel: string; streamName: string }>;
  schoolStudents: Array<{ id: string; admissionNumber: string; firstName: string; lastName: string; streamId: string | null }>;
  circulars: Array<{ id: string; title: string; category: string; fileName: string }>;
};

export default function App() {
  const [apiUrl, setApiUrl] = useState("https://nexelimu-pqnz.vercel.app"); // Android emulator -> localhost:3000
  const [slug, setSlug] = useState("alliance-high");
  const [roleView, setRoleView] = useState<"TEACHER" | "PARENT">("TEACHER");
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [outboxCount, setOutboxCount] = useState(0);
  const [statusText, setStatusText] = useState("Offline-First SQLite Ready");

  useEffect(() => {
    initOfflineTables();
    const cached = getCachedBundle<Bundle>(slug);
    if (cached) setBundle(cached);
    setOutboxCount(getOutboxCount());
  }, [slug]);

  async function syncNow() {
    try {
      setStatusText("Syncing with Nexelimu Cloud...");
      if (bundle?.school?.id) {
        const pushed = await flushOutboxToServer(apiUrl, bundle.school.id);
        setOutboxCount(getOutboxCount());
        if (pushed > 0) setStatusText(`Synced ${pushed} offline record(s)!`);
      }
      const res = await fetch(`${apiUrl}/api/mobile/sync?slug=${slug}`);
      const fresh = (await res.json()) as Bundle;
      saveCachedBundle(slug, fresh);
      setBundle(fresh);
      setStatusText(`✓ Online & Cached (${fresh.schoolStudents.length} learners)`);
    } catch {
      setStatusText("⚠ Offline Mode — Working from Local SQLite");
    }
  }

  function queueQuickPresentRollCall() {
    if (!bundle || !bundle.schoolStreams[0]) return;
    const stream = bundle.schoolStreams[0];
    const today = new Date().toISOString().slice(0, 10);
    const entries = bundle.schoolStudents
      .filter((s) => s.streamId === stream.id)
      .map((s) => ({ studentId: s.id, status: "PRESENT", clientUpdatedAt: new Date().toISOString() }));

    enqueueOfflineMutation(bundle.school.id, "ROLL_CALL", {
      streamId: stream.id,
      attendanceDate: today,
      sessionType: "MORNING",
      clientSyncId: `mob_${stream.id}_${today}_${Date.now()}`,
      entries,
    });
    setOutboxCount(getOutboxCount());
    setStatusText("Saved to Offline Outbox — Will sync when online!");
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.badge}>NEXELIMU UNIFIED MOBILE OS</Text>
        <Text style={styles.title}>{bundle?.school?.name || "Nexelimu Mobile"}</Text>
        <Text style={styles.sub}>{statusText} • Queued Offline: {outboxCount}</Text>

        <View style={styles.card}>
          <TextInput value={apiUrl} onChangeText={setApiUrl} style={styles.input} placeholder="Server URL" placeholderTextColor="#64748b" />
          <TextInput value={slug} onChangeText={setSlug} style={styles.input} placeholder="School Slug" placeholderTextColor="#64748b" />
          <TouchableOpacity style={styles.btnPrimary} onPress={syncNow}>
            <Text style={styles.btnPrimaryText}>↻ Pull Offline Data &amp; Flush Sync Queue</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.row}>
          {(["TEACHER", "PARENT"] as const).map((r) => (
            <TouchableOpacity key={r} style={[styles.tab, roleView === r && styles.tabActive]} onPress={() => setRoleView(r)}>
              <Text style={styles.tabText}>{r === "TEACHER" ? "Teacher / Staff View" : "Parent / Learner View"}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {roleView === "TEACHER" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>30-Second Offline Roll Call</Text>
            <TouchableOpacity style={styles.btnSecondary} onPress={queueQuickPresentRollCall}>
              <Text style={styles.btnPrimaryText}>✓ Mark First Stream Present (Offline Queue)</Text>
            </TouchableOpacity>
            {bundle?.schoolStudents.map((st) => (
              <Text key={st.id} style={styles.item}>{st.admissionNumber} — {st.firstName} {st.lastName}</Text>
            ))}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>School Circulars &amp; Newsletters</Text>
            {bundle?.circulars.map((c) => (
              <Text key={c.id} style={styles.item}>[{c.category}] {c.title} ({c.fileName})</Text>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#020617" },
  scroll: { padding: 20, gap: 14 },
  badge: { color: "#34d399", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  title: { color: "#f8fafc", fontSize: 24, fontWeight: "800" },
  sub: { color: "#94a3b8", fontSize: 12 },
  card: { backgroundColor: "#0f172a", borderRadius: 14, padding: 14, gap: 10 },
  cardTitle: { color: "#f8fafc", fontSize: 16, fontWeight: "700" },
  input: { backgroundColor: "#020617", color: "#f8fafc", borderRadius: 8, padding: 10, fontSize: 13 },
  btnPrimary: { backgroundColor: "#10b981", padding: 12, borderRadius: 10, alignItems: "center" },
  btnSecondary: { backgroundColor: "#6366f1", padding: 12, borderRadius: 10, alignItems: "center" },
  btnPrimaryText: { color: "#020617", fontWeight: "700", fontSize: 13 },
  row: { flexDirection: "row", gap: 8 },
  tab: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: "#0f172a", alignItems: "center" },
  tabActive: { backgroundColor: "#1e293b", borderWidth: 1, borderColor: "#34d399" },
  tabText: { color: "#f8fafc", fontSize: 12, fontWeight: "600" },
  item: { color: "#cbd5e1", fontSize: 13, paddingVertical: 4 },
});
