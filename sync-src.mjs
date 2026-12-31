/* VoiceBridge optional sync (AWS Amplify Gen 3 backend).
 *
 * Privacy default: sync is OFF unless the user turns it on here AND signs
 * in. While off — or while signed out — nothing leaves the device; the app
 * behaves exactly as the original on-device version.
 *
 * The backend URL and publishable key are inlined at build time by build.js
 * from AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY, which every
 * Amplify Gen 3 deployment of an app with a backend sets (and `local run`
 * sets for the local stack). They are placeholders (empty) in a build made
 * without a backend, in which case the UI says sync is not available on
 * this deployment instead of pretending. The publishable key is safe in
 * browser code: it only grants the anon/signed-in role, and row level
 * security on public.tasks keeps every row owner-only.
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";

const BACKEND_URL = typeof __VB_BACKEND_URL__ !== "undefined" ? __VB_BACKEND_URL__ : "";
const BACKEND_KEY = typeof __VB_BACKEND_KEY__ !== "undefined" ? __VB_BACKEND_KEY__ : "";
const configured = Boolean(BACKEND_URL && BACKEND_KEY);

const STR = {
  ar: {
    title: "☁️ المزامنة الاختيارية",
    off: "المزامنة مقفولة — مهامك على جهازك بس، ومفيش حاجة بتطلع بره المتصفح.",
    unavailable: "المزامنة مش مفعّلة على النسخة دي لسه (الخلفية لسه ما اتنشرتش). مهامك شغالة على جهازك عادي.",
    enable: "فعّل المزامنة",
    disable: "اقفل المزامنة",
    signInPrompt: "سجّل دخولك عشان مهامك تتزامن وتوصلك على أي جهاز. كل مستخدم بيشوف مهامه هو بس.",
    email: "الإيميل", password: "كلمة السر",
    signIn: "تسجيل دخول", signUp: "حساب جديد", signOut: "تسجيل خروج",
    signedInAs: "المزامنة شغالة لـ",
    syncing: "بيزامن…", synced: "اتزامنت ✅", syncError: "المزامنة وقفت بسبب مشكلة — مهامك محفوظة على جهازك، جرّب تاني.",
    authError: "تسجيل الدخول ما نفعش — اتأكد من الإيميل وكلمة السر وجرّب تاني.",
    checkEmail: "الحساب اتعمل — لو وصلك إيميل تأكيد، أكّده وبعدين سجّل دخول.",
    paused: "المزامنة واقفة لحد ما تسجّل دخول. مهامك على جهازك زي ما هي.",
    offNote: "اتقفلت المزامنة. اللي اتزامن قبل كده لسه موجود في حسابك لحد ما تحذفه من هناك."
  },
  en: {
    title: "☁️ Optional sync",
    off: "Sync is off — your tasks stay on this device; nothing leaves your browser.",
    unavailable: "Sync is not enabled on this deployment yet (the backend is not deployed). Your tasks still work on-device.",
    enable: "Turn sync on",
    disable: "Turn sync off",
    signInPrompt: "Sign in so your tasks sync and follow you across devices. Each user only ever sees their own tasks.",
    email: "Email", password: "Password",
    signIn: "Sign in", signUp: "Create account", signOut: "Sign out",
    signedInAs: "Syncing for",
    syncing: "Syncing…", synced: "Synced ✅", syncError: "Sync hit a problem — your tasks are safe on this device; try again.",
    authError: "Sign-in failed — check your email and password and try again.",
    checkEmail: "Account created — if a confirmation email arrives, confirm it, then sign in.",
    paused: "Sync is paused until you sign in. Your tasks stay on this device.",
    offNote: "Sync is off. Anything synced earlier stays in your account until you delete it there."
  }
};

function lang() { return document.documentElement.lang === "en" ? "en" : "ar"; }
function s() { return STR[lang()]; }
function $(id) { return document.getElementById(id); }

let client = null;
function backend() {
  if (!client) client = createClient(BACKEND_URL, BACKEND_KEY);
  return client;
}

let enabled = false;
try { enabled = localStorage.getItem("vb_sync_enabled") === "1"; } catch (e) { enabled = false; }
let sessionUser = null;
let applyingRemote = false;
let pushTimer = null;

function setStatus(text) { const el = $("syncStatus"); if (el) el.textContent = text; }

function render() {
  const str = s();
  if (!$("syncCard")) return;
  $("syncTitle").textContent = str.title;
  $("syncToggle").textContent = enabled ? str.disable : str.enable;
  $("syncToggle").disabled = !configured;
  $("syncAuth").style.display = enabled && configured && !sessionUser ? "" : "none";
  $("syncSignedIn").style.display = enabled && configured && sessionUser ? "" : "none";
  $("syncPrompt").textContent = str.signInPrompt;
  $("syncEmail").placeholder = str.email;
  $("syncPassword").placeholder = str.password;
  $("syncSignInBtn").textContent = str.signIn;
  $("syncSignUpBtn").textContent = str.signUp;
  $("syncSignOutBtn").textContent = str.signOut;
  if (sessionUser) $("syncWho").textContent = str.signedInAs + " " + (sessionUser.email || "");
  if (!configured) setStatus(str.unavailable);
  else if (!enabled) setStatus(str.off);
  else if (!sessionUser) setStatus(str.paused);
}

/* ---- task <-> row mapping ---- */
function taskToRow(task) {
  const first = (task.amounts && task.amounts[0]) || null;
  return {
    client_id: task.id,
    title: task.title,
    raw: task.raw || null,
    done: Boolean(task.done),
    priority: task.priority || "medium",
    category: task.category || "general",
    date_label: task.dateLabel || null,
    time_label: task.time || null,
    due_at: task.dueISO || null,
    amount: first ? first.value : null,
    currency: first ? first.currency : null,
    amounts: task.amounts || [],
    people: task.people || [],
    created_at: task.createdAt || new Date().toISOString(),
    updated_at: task.updatedAt || task.createdAt || new Date().toISOString()
  };
}
function rowToTask(row) {
  return {
    id: row.client_id,
    title: row.title,
    raw: row.raw || row.title,
    done: Boolean(row.done),
    priority: row.priority || "medium",
    category: row.category || "general",
    date: row.due_at ? row.due_at.slice(0, 10) : null,
    dateLabel: row.date_label || null,
    time: row.time_label || null,
    dueISO: row.due_at || null,
    amounts: Array.isArray(row.amounts) ? row.amounts : [],
    people: Array.isArray(row.people) ? row.people : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/* ---- reconcile: pull, merge (newer updated_at wins), push, prune ---- */
async function reconcile() {
  if (!enabled || !configured || !sessionUser) return;
  const app = window.VoiceBridgeApp;
  if (!app) return;
  setStatus(s().syncing);
  try {
    const pulled = await backend().from("tasks").select("*");
    if (pulled.error) throw pulled.error;
    const remote = pulled.data || [];
    const local = app.getTasks().slice();
    const byId = new Map(local.map((t) => [t.id, t]));
    let changed = false;
    for (const row of remote) {
      const mine = byId.get(row.client_id);
      if (!mine) { local.push(rowToTask(row)); changed = true; }
      else if (String(row.updated_at) > String(mine.updatedAt || mine.createdAt || "")) {
        Object.assign(mine, rowToTask(row)); changed = true;
      }
    }
    if (changed) {
      applyingRemote = true;
      try { app.setTasks(local); } finally { applyingRemote = false; }
    }
    const rows = app.getTasks().map(taskToRow);
    if (rows.length) {
      const up = await backend().from("tasks").upsert(rows, { onConflict: "owner_id,client_id" });
      if (up.error) throw up.error;
    }
    const localIds = new Set(app.getTasks().map((t) => t.id));
    const stale = remote.filter((r) => !localIds.has(r.client_id)).map((r) => r.client_id);
    if (stale.length) {
      const del = await backend().from("tasks").delete().in("client_id", stale);
      if (del.error) throw del.error;
    }
    setStatus(s().synced);
  } catch (err) {
    console.warn("VoiceBridge sync:", err && (err.code || err.message) || err);
    setStatus(s().syncError);
  }
}

function schedulePush() {
  if (!enabled || !sessionUser || applyingRemote) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(reconcile, 800);
}

async function refreshSession() {
  if (!configured) { sessionUser = null; render(); return; }
  try {
    const { data } = await backend().auth.getSession();
    sessionUser = (data && data.session && data.session.user) || null;
  } catch (e) { sessionUser = null; }
  render();
  if (enabled && sessionUser) reconcile();
}

async function signIn(signUp) {
  const email = $("syncEmail").value.trim();
  const password = $("syncPassword").value;
  if (!email || !password) { setStatus(s().authError); return; }
  setStatus(s().syncing);
  try {
    const auth = backend().auth;
    const res = signUp
      ? await auth.signUp.email({ email, password, name: email.split("@")[0] })
      : await auth.signIn.email({ email, password });
    if (res.error) throw res.error;
    if (signUp) {
      // Some setups require email confirmation before a session exists.
      const { data } = await auth.getSession();
      if (!data || !data.session) { setStatus(s().checkEmail); render(); return; }
    }
    $("syncPassword").value = "";
    await refreshSession();
  } catch (err) {
    console.warn("VoiceBridge auth:", err && (err.code || err.message) || err);
    setStatus(s().authError);
  }
}

function init() {
  if (!$("syncCard")) return;
  render();
  $("syncToggle").addEventListener("click", async () => {
    enabled = !enabled;
    try { localStorage.setItem("vb_sync_enabled", enabled ? "1" : "0"); } catch (e) {}
    if (!enabled) { render(); setStatus(s().offNote); return; }
    render();
    await refreshSession();
  });
  $("syncSignInBtn").addEventListener("click", () => signIn(false));
  $("syncSignUpBtn").addEventListener("click", () => signIn(true));
  $("syncSignOutBtn").addEventListener("click", async () => {
    try { await backend().auth.signOut(); } catch (e) {}
    sessionUser = null;
    render();
  });
  document.addEventListener("vb:tasks-changed", schedulePush);
  document.addEventListener("vb:lang-changed", render);
  if (enabled && configured) refreshSession();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
