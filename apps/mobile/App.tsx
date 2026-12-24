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
                  {loading ? "Please wait..." : authScreen === "LOGIN" ? "Sign In →" : "Submit for Approval →"}
                </Text>
              </TouchableOpacity>

              <View style={styles.footerLinks}>
                <TouchableOpacity onPress={() => { setAuthMsg(""); setAuthScreen(authScreen === "LOGIN" ? "JOIN" : "LOGIN"); }}>
                  <Text style={{ color: c.accent, fontSize: 12, fontWeight: "700" }}>
                    {authScreen === "LOGIN" ? "New Teacher / Learner? Register →" : "← Back to Sign In"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => Linking.openURL(`${API_URL}/forgot-password`)}>
                  <Text style={{ color: "#f59e0b", fontSize: 12 }}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={() => Linking.openURL(`${API_URL}/register-school`)} style={{ marginTop: 6, alignItems: "center" }}>
                <Text style={{ color: c.sub, fontSize: 12 }}>Principal / ICT Admin? Onboard a New School →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Authenticated Role-Locked School Workspace */
            <>
              <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={styles.topBar}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kicker}>{session.role} • {session.schoolName}</Text>
                    <Text style={[styles.heroTitle, { color: c.text }]}>Welcome, {session.fullName}</Text>
                  </View>
                  <TouchableOpacity onPress={signOut} style={styles.logoutBtn}>
                    <Text style={{ color: "#f43f5e", fontSize: 12, fontWeight: "700" }}>Sign Out</Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.subText, { color: c.sub }]}>{syncStatus} • Offline Outbox: {outboxCount}</Text>
                <TouchableOpacity onPress={() => syncSchoolBundle(session)} style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>↻ Sync School Data &amp; Flush Offline Queue</Text>
                </TouchableOpacity>
              </View>

              {session.role !== "STUDENT" ? (
                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                  <Text style={[styles.sectionTitle, { color: c.text }]}>Staff &amp; ICT Operations</Text>
                  <TouchableOpacity onPress={queueRollCall} style={styles.btnIndigo}>
                    <Text style={styles.btnIndigoText}>✓ Mark First Stream Present (Offline Roll Call)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => Linking.openURL(`${API_URL}/login`)} style={[styles.pill, { borderColor: c.border, backgroundColor: c.input }]}>
                    <Text style={{ color: c.text, fontWeight: "700", fontSize: 12 }}>Open Full Web Console (ICT Approvals, Marks &amp; Finance) →</Text>
                  </TouchableOpacity>
                  {bundle?.schoolStudents.map((st) => (
                    <Text key={st.id} style={{ color: c.sub, fontSize: 13 }}>• {st.admissionNumber} — {st.firstName} {st.lastName}</Text>
                  ))}
                </View>
              ) : (
                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                  <Text style={[styles.sectionTitle, { color: c.text }]}>Learner &amp; Parent Services</Text>
                  <TouchableOpacity onPress={() => Linking.openURL(`${API_URL}/login`)} style={styles.btnIndigo}>
                    <Text style={styles.btnIndigoText}>📄 View QR Report Forms &amp; Pay Fees via M-Pesa →</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>School Circulars &amp; Newsletters</Text>
                {bundle?.circulars.length ? bundle.circulars.map((cir) => (
                  <Text key={cir.id} style={{ color: c.sub, fontSize: 13 }}>[{cir.category}] {cir.title}</Text>
                )) : <Text style={{ color: c.sub, fontSize: 12 }}>No circulars published yet.</Text>}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 18, gap: 14 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logoBadge: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#10b981", alignItems: "center", justifyContent: "center" },
  logoText: { color: "#020617", fontWeight: "900", fontSize: 13 },
  brandTitle: { fontSize: 19, fontWeight: "800" },
  themeBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 11 },
  kicker: { color: "#10b981", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  heroTitle: { fontSize: 21, fontWeight: "800" },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  subText: { fontSize: 12, lineHeight: 18 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13 },
  row: { flexDirection: "row", gap: 8 },
  pill: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, alignItems: "center" },
  btnPrimary: { backgroundColor: "#10b981", paddingVertical: 13, borderRadius: 12, alignItems: "center" },
  btnPrimaryText: { color: "#020617", fontWeight: "800", fontSize: 13 },
  btnIndigo: { backgroundColor: "#6366f1", paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  btnIndigoText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
  logoutBtn: { backgroundColor: "rgba(244,63,94,0.15)", borderWidth: 1, borderColor: "rgba(244,63,94,0.4)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  footerLinks: { flexDirection: "row", justifyContent: "space-between", paddingTop: 6 },
  alertBox: { backgroundColor: "rgba(245,158,11,0.15)", borderWidth: 1, borderColor: "rgba(245,158,11,0.4)", borderRadius: 10, padding: 10 },
  alertText: { color: "#fbbf24", fontSize: 12 },
});
