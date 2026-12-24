import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Linking } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { initOfflineTables, saveCachedBundle, getCachedBundle, enqueueOfflineMutation, getOutboxCount, flushOutboxToServer } from "./src/offlineDb";

const API = "https://" + ["nexelimu-pqnz", "vercel", "app"].join(".");
type User = { id: string; fullName: string; email: string; role: "MAIN_ADMIN" | "TEACHER" | "STUDENT"; schoolId: string; schoolSlug: string; schoolName: string };
type Bundle = { school: { id: string; name: string; slug: string }; schoolStreams: Array<{ id: string; gradeLevel: string; streamName: string }>; schoolStudents: Array<{ id: string; admissionNumber: string; firstName: string; lastName: string; streamId: string | null }>; circulars: Array<{ id: string; title: string; category: string }> };

export default function App() {
  const [dark, setDark] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<"HOME" | "LEARNERS" | "CIRCULARS">("HOME");
  const [query, setQuery] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"LOGIN" | "JOIN">("LOGIN");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [admNo, setAdmNo] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [queued, setQueued] = useState(0);
  const [syncTxt, setSyncTxt] = useState("Ready");

  const c = dark
    ? { bg: "#020617", card: "#0f172a", inp: "#020617", brd: "#1e293b", txt: "#f8fafc", sub: "#94a3b8" }
    : { bg: "#f8fafc", card: "#ffffff", inp: "#f1f5f9", brd: "#cbd5e1", txt: "#0f172a", sub: "#475569" };

  useEffect(() => {
    initOfflineTables();
    const u = getCachedBundle<User>("__session__");
    if (u) { setUser(u); const b = getCachedBundle<Bundle>(u.schoolSlug); if (b) setBundle(b); }
    setQueued(getOutboxCount());
  }, []);

  async function submitAuth() {
    setBusy(true); setMsg("");
    try {
      const action = mode === "LOGIN" ? "LOGIN" : "REGISTER_MEMBER";
      const res = await fetch(`${API}/api/mobile/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, password, schoolCode, role, fullName, admissionNumber: admNo }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      if (mode === "LOGIN") { saveCachedBundle("__session__", data.user); setUser(data.user); await syncData(data.user); }
      else { setMsg(`✓ ${data.message}`); setMode("LOGIN"); }
    } catch (e: unknown) { setMsg(e instanceof Error ? e.message : "Error"); }
    finally { setBusy(false); }
  }

  async function syncData(u: User) {
    try {
      setSyncTxt("Syncing...");
      const n = await flushOutboxToServer(API, u.schoolId);
      setQueued(getOutboxCount());
      const res = await fetch(`${API}/api/mobile/sync?slug=${encodeURIComponent(u.schoolSlug)}`);
      if (!res.ok) throw new Error("Offline");
      const fresh = (await res.json()) as Bundle;
      saveCachedBundle(u.schoolSlug, fresh); setBundle(fresh);
      setSyncTxt(n > 0 ? `✓ Synced ${n} offline item(s)` : `✓ Synced (${fresh.schoolStudents.length} learners)`);
    } catch { setSyncTxt("⚠ Offline Mode — Cached Data Active"); }
  }

  function markPresent() {
    if (!user || !bundle?.schoolStreams[0]) return;
    const st = bundle.schoolStreams[0]; const dt = new Date().toISOString().slice(0, 10);
    const entries = bundle.schoolStudents.filter((s) => s.streamId === st.id).map((s) => ({ studentId: s.id, status: "PRESENT", clientUpdatedAt: new Date().toISOString() }));
    enqueueOfflineMutation(user.schoolId, "ROLL_CALL", { streamId: st.id, attendanceDate: dt, sessionType: "MORNING", clientSyncId: `mob_${st.id}_${dt}_${Date.now()}`, entries });
    setQueued(getOutboxCount()); setSyncTxt("Queued offline — Tap Sync when online");
  }

  const filteredStudents = (bundle?.schoolStudents || []).filter((st) => `${st.admissionNumber} ${st.firstName} ${st.lastName}`.toLowerCase().includes(query.toLowerCase()));
  const filteredCirculars = (bundle?.circulars || []).filter((cir) => `${cir.category} ${cir.title}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "bottom"]} style={[s.box, { backgroundColor: c.bg }]}>
        <StatusBar style={dark ? "light" : "dark"} />
        <ScrollView contentContainerStyle={s.pad}>
          <View style={s.rowBetween}>
            <View style={s.row}>
              {user && <TouchableOpacity onPress={() => setMenuOpen(!menuOpen)} style={[s.pillBtn, { backgroundColor: c.card, borderColor: c.brd }]}><Text style={{ color: "#10b981", fontWeight: "800", fontSize: 12 }}>☰</Text></TouchableOpacity>}
              <View style={s.nx}><Text style={s.nxTxt}>NX</Text></View>
              <Text style={[s.h1, { color: c.txt }]}>Nexelimu</Text>
            </View>
            <TouchableOpacity onPress={() => setDark(!dark)} style={[s.pillBtn, { backgroundColor: c.card, borderColor: c.brd }]}>
              <Text style={{ color: c.txt, fontSize: 12, fontWeight: "700" }}>{dark ? "☀️ Light" : "🌙 Dark"}</Text>
            </TouchableOpacity>
          </View>

          {!user ? (
            <View style={[s.card, { backgroundColor: c.card, borderColor: c.brd }]}>
              <Text style={s.tag}>KENYA&apos;S UNIFIED SCHOOL OS</Text>
              <Text style={[s.h2, { color: c.txt }]}>{mode === "LOGIN" ? "Sign In to Your School" : "Teacher & Learner Registration"}</Text>
              {msg ? <Text style={s.warn}>{msg}</Text> : null}
              {mode === "JOIN" && (
                <>
                  <TextInput value={schoolCode} onChangeText={setSchoolCode} autoCapitalize="none" placeholder="School Code *" placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.inp, color: c.txt, borderColor: c.brd }]} />
                  <View style={s.row}>
                    {(["STUDENT", "TEACHER"] as const).map((r) => (
                      <TouchableOpacity key={r} onPress={() => setRole(r)} style={[s.flexBtn, { borderColor: role === r ? "#10b981" : c.brd, backgroundColor: c.inp }]}>
                        <Text style={{ color: c.txt, fontWeight: "700", fontSize: 12 }}>{r === "STUDENT" ? "Learner / Parent" : "Teacher / Staff"}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput value={fullName} onChangeText={setFullName} placeholder="Full Name *" placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.inp, color: c.txt, borderColor: c.brd }]} />
                  {role === "STUDENT" && <TextInput value={admNo} onChangeText={setAdmNo} autoCapitalize="characters" placeholder="Admission No. (e.g. ADM-1001)" placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.inp, color: c.txt, borderColor: c.brd }]} />}
                </>
              )}
              <TextInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email Address *" placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.inp, color: c.txt, borderColor: c.brd }]} />
              <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Password *" placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.inp, color: c.txt, borderColor: c.brd }]} />
              <TouchableOpacity disabled={busy} onPress={submitAuth} style={s.btnGreen}><Text style={s.btnGreenTxt}>{busy ? "Please wait..." : mode === "LOGIN" ? "Sign In →" : "Submit for Approval →"}</Text></TouchableOpacity>
              <View style={s.rowBetween}>
                <TouchableOpacity onPress={() => { setMsg(""); setMode(mode === "LOGIN" ? "JOIN" : "LOGIN"); }}><Text style={{ color: "#10b981", fontSize: 12, fontWeight: "700" }}>{mode === "LOGIN" ? "New Teacher / Learner? Register →" : "← Back to Sign In"}</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => Linking.openURL(`${API}/forgot-password`)}><Text style={{ color: "#f59e0b", fontSize: 12 }}>Forgot Password?</Text></TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => Linking.openURL(`${API}/register-school`)} style={{ alignItems: "center" }}><Text style={{ color: c.sub, fontSize: 12 }}>Principal / ICT Admin? Onboard a School →</Text></TouchableOpacity>
            </View>
          ) : (
            <>
              {menuOpen && (
                <View style={[s.card, { backgroundColor: c.card, borderColor: "#10b981" }]}>
                  <Text style={s.tag}>ROLE MENU • {user.role}</Text>
                  <View style={s.row}>
                    {(["HOME", ...(user.role !== "STUDENT" ? ["LEARNERS"] : []), "CIRCULARS"] as const).map((t) => (
                      <TouchableOpacity key={t} onPress={() => { setTab(t as typeof tab); setMenuOpen(false); }} style={[s.flexBtn, { borderColor: tab === t ? "#10b981" : c.brd, backgroundColor: c.inp }]}>
                        <Text style={{ color: c.txt, fontWeight: "700", fontSize: 11 }}>{t}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity onPress={() => Linking.openURL(`${API}/login`)} style={s.btnIndigo}>
                    <Text style={s.btnIndigoText}>Open Full Web Console (Reports, Exam Analysis &amp; Downloads) →</Text>
                  </TouchableOpacity>
                </View>
              )}

              <TextInput value={query} onChangeText={setQuery} placeholder="🔍 Search learners, circulars, assignments..." placeholderTextColor="#64748b" style={[s.inp, { backgroundColor: c.card, color: c.txt, borderColor: c.brd }]} />

              <View style={[s.card, { backgroundColor: c.card, borderColor: c.brd }]}>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}><Text style={s.tag}>{user.role} • {user.schoolName}</Text><Text style={[s.h2, { color: c.txt }]}>Welcome, {user.fullName}</Text></View>
                  <TouchableOpacity onPress={() => { saveCachedBundle("__session__", null); setUser(null); }} style={s.outBtn}><Text style={{ color: "#f43f5e", fontSize: 12, fontWeight: "700" }}>Sign Out</Text></TouchableOpacity>
                </View>
                <Text style={{ color: c.sub, fontSize: 12 }}>{syncTxt} • Offline Queue: {queued}</Text>
                <TouchableOpacity onPress={() => syncData(user)} style={s.btnGreen}><Text style={s.btnGreenTxt}>↻ Sync School Data &amp; Flush Queue</Text></TouchableOpacity>
              </View>

              {user.role !== "STUDENT" && (tab === "HOME" || tab === "LEARNERS") && (
                <View style={[s.card, { backgroundColor: c.card, borderColor: c.brd }]}>
                  <Text style={[s.h3, { color: c.txt }]}>Staff &amp; ICT Operations</Text>
                  <TouchableOpacity onPress={markPresent} style={s.btnIndigo}><Text style={s.btnIndigoText}>✓ Mark First Stream Present (Offline Roll Call)</Text></TouchableOpacity>
                  {filteredStudents.map((st) => <Text key={st.id} style={{ color: c.sub, fontSize: 13 }}>• {st.admissionNumber} — {st.firstName} {st.lastName}</Text>)}
                </View>
              )}

              {(tab === "HOME" || tab === "CIRCULARS") && (
                <View style={[s.card, { backgroundColor: c.card, borderColor: c.brd }]}>
                  <Text style={[s.h3, { color: c.txt }]}>Newsletters, Assignments &amp; Announcements</Text>
                  {filteredCirculars.length ? filteredCirculars.map((cir) => <Text key={cir.id} style={{ color: c.sub, fontSize: 13 }}>[{cir.category}] {cir.title}</Text>) : <Text style={{ color: c.sub, fontSize: 12 }}>No matching circulars found.</Text>}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  box: { flex: 1 }, pad: { padding: 18, gap: 14 }, rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 }, nx: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#10b981", alignItems: "center", justifyContent: "center" },
  nxTxt: { color: "#020617", fontWeight: "900", fontSize: 13 }, h1: { fontSize: 19, fontWeight: "800" }, h2: { fontSize: 20, fontWeight: "800" }, h3: { fontSize: 16, fontWeight: "700" },
  pillBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }, card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 11 },
  tag: { color: "#10b981", fontSize: 10, fontWeight: "800", letterSpacing: 1 }, inp: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13 },
  flexBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center" },
  btnGreen: { backgroundColor: "#10b981", paddingVertical: 13, borderRadius: 12, alignItems: "center" }, btnGreenTxt: { color: "#020617", fontWeight: "800", fontSize: 13 },
  btnIndigo: { backgroundColor: "#6366f1", paddingVertical: 12, borderRadius: 12, alignItems: "center" }, btnIndigoText: { color: "#ffffff", fontWeight: "700", fontSize: 12 },
  outBtn: { backgroundColor: "rgba(244,63,94,0.15)", borderWidth: 1, borderColor: "rgba(244,63,94,0.4)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  warn: { color: "#fbbf24", fontSize: 12 },
});
