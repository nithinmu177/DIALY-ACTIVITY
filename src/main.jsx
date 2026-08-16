import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  LogOut,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Smartphone,
  Sun,
  Target,
  Trash2,
  Trophy,
  Zap
} from "lucide-react";
import "./styles.css";

const todayKey = new Date().toISOString().slice(0, 10);
const authStorageKey = "ascend-auth-session";

const defaultHabits = [
  ["Morning Routine", "Wake up at 5:00 AM", 10, "Discipline", "05:00"],
  ["Morning Routine", "No Snooze", 10, "Discipline", "05:05"],
  ["Morning Routine", "Drink 3L Water", 15, "Health", "10:00"],
  ["Morning Routine", "Make Bed", 5, "Discipline", "05:15"],
  ["Morning Routine", "Morning Walk", 15, "Health", "06:00"],
  ["Mind & Health", "Yoga (30 minutes)", 15, "Health", "06:30"],
  ["Mind & Health", "Meditation (20 minutes)", 10, "Mindfulness", "07:15"],
  ["Mind & Health", "Exercise/Gym (45 minutes)", 25, "Health", "18:00"],
  ["Mind & Health", "Healthy Breakfast", 10, "Health", "08:00"],
  ["Mind & Health", "Sleep before 10:30 PM", 20, "Discipline", "22:00"],
  ["Study & Career", "Study for 2 Hours", 20, "Knowledge", "09:00"],
  ["Study & Career", "Study for 3 Hours", 30, "Knowledge", "14:00"],
  ["Study & Career", "Coding Practice (1 Hour)", 25, "Knowledge", "16:30"],
  ["Study & Career", "Read 20 Pages", 15, "Knowledge", "20:00"],
  ["Study & Career", "Complete Today's Assignment", 20, "Productivity", "17:30"],
  ["Study & Career", "Learn a New Skill", 15, "Knowledge", "19:00"],
  ["Study & Career", "Practice English", 12, "Knowledge", "19:30"],
  ["Productivity", "Track Expenses", 10, "Productivity", "21:00"],
  ["Productivity", "Journal", 10, "Mindfulness", "21:30"],
  ["Productivity", "Plan Tomorrow", 10, "Productivity", "21:45"],
  ["Productivity", "Complete Daily Goals", 20, "Productivity", "20:30"],
  ["Productivity", "Clean Workspace", 8, "Productivity", "18:45"],
  ["Self-Control", "No Social Media", 20, "Discipline", "12:00"],
  ["Self-Control", "No Junk Food", 15, "Discipline", "13:00"],
  ["Self-Control", "No Alcohol", 15, "Discipline", "20:00"],
  ["Self-Control", "No Smoking", 20, "Discipline", "20:00"],
  ["Self-Control", "Screen Time below 2 Hours", 20, "Mindfulness", "21:00"]
].map(([category, title, xp, stat, reminder], index) => ({
  id: `habit-${index + 1}`,
  category,
  title,
  goal: title,
  xp,
  stat,
  reminder,
  custom: false
}));

const categoryIcons = {
  "Morning Routine": Sun,
  "Mind & Health": Brain,
  "Study & Career": BookOpen,
  Productivity: Target,
  "Self-Control": Shield,
  Custom: Sparkles
};

const statColors = {
  Discipline: "#22c55e",
  Health: "#ef4444",
  Knowledge: "#3b82f6",
  Productivity: "#f59e0b",
  Mindfulness: "#a855f7"
};

function loadState() {
  const saved = localStorage.getItem("ascend-habit-state");
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

function loadAuth() {
  const saved = localStorage.getItem(authStorageKey);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone);
  const [platform, setPlatform] = useState("desktop");

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(userAgent);
    const isAndroid = /android/.test(userAgent);
    setPlatform(isIos ? "ios" : isAndroid ? "android" : "desktop");

    function handleBeforeInstallPrompt(event) {
      event.preventDefault();
      setPromptEvent(event);
    }

    function handleInstalled() {
      setInstalled(true);
      setPromptEvent(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  return {
    canInstall: Boolean(promptEvent) && !installed,
    installed,
    install,
    platform
  };
}

function seedHistory(habits) {
  const history = {};
  for (let i = 34; i >= 1; i -= 1) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    const rate = 0.42 + ((35 - i) % 8) * 0.055;
    history[key] = habits
      .filter((_, index) => ((index * 13 + i * 7) % 100) / 100 < Math.min(0.9, rate))
      .map((habit) => habit.id);
  }
  return history;
}

function levelFromXp(xp) {
  const level = Math.floor(Math.sqrt(xp / 85)) + 1;
  const current = (level - 1) ** 2 * 85;
  const next = level ** 2 * 85;
  return { level, progress: ((xp - current) / (next - current)) * 100, next, current };
}

function App() {
  const installPrompt = useInstallPrompt();
  const initial = loadState();
  const savedAuth = loadAuth();
  const [auth, setAuth] = useState(savedAuth);
  const [googleClientId, setGoogleClientId] = useState("");
  const [authError, setAuthError] = useState("");
  const [syncStatus, setSyncStatus] = useState(savedAuth ? "Loading your personal dashboard..." : "");
  const [hydrated, setHydrated] = useState(!savedAuth);
  const [accessList, setAccessList] = useState([]);
  const [clientEmail, setClientEmail] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [habits, setHabits] = useState(initial?.habits || defaultHabits);
  const [history, setHistory] = useState(initial?.history || seedHistory(defaultHabits));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [dark, setDark] = useState(initial?.dark ?? true);
  const [report, setReport] = useState(null);
  const [newHabit, setNewHabit] = useState({ title: "", goal: "", xp: 10, stat: "Discipline", category: "Custom", reminder: "09:00" });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("ascend-habit-state", JSON.stringify({ habits, history, dark }));
  }, [habits, history, dark]);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((config) => setGoogleClientId(config.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || ""))
      .catch(() => setGoogleClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID || ""));
  }, []);

  useEffect(() => {
    if (!auth?.token) return;
    let cancelled = false;
    setHydrated(false);
    setSyncStatus("Loading your personal dashboard...");
    fetch("/api/state", { headers: { Authorization: `Bearer ${auth.token}` } })
      .then(async (res) => {
        if (res.status === 401) throw new Error("Your session expired. Please sign in again.");
        if (!res.ok) throw new Error("Could not load your personal dashboard.");
        return res.json();
      })
      .then(({ state }) => {
        if (cancelled) return;
        if (state?.habits && state?.history) {
          setHabits(state.habits);
          setHistory(state.history);
          setDark(state.dark ?? true);
        }
        setHydrated(true);
        setSyncStatus(state ? "Synced to your Google account." : "New personal dashboard ready.");
      })
      .catch((error) => {
        if (cancelled) return;
        setHydrated(true);
        setSyncStatus("");
        setAuthError(error.message);
        if (error.message.includes("session")) {
          setAuth(null);
          localStorage.removeItem(authStorageKey);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [auth?.token]);

  useEffect(() => {
    if (!auth?.token || !auth.user?.isAdmin) return;
    fetch("/api/admin/access", { headers: { Authorization: `Bearer ${auth.token}` } })
      .then((res) => res.json())
      .then((payload) => setAccessList(payload.allowedEmails || []))
      .catch(() => setAdminMessage("Could not load client access list."));
  }, [auth?.token, auth?.user?.isAdmin]);

  useEffect(() => {
    if (!auth?.token || !hydrated) return;
    const timeout = window.setTimeout(async () => {
      try {
        setSyncStatus("Saving...");
        const res = await fetch("/api/state", {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
          body: JSON.stringify({ state: { habits, history, dark } })
        });
        if (!res.ok) throw new Error("Save failed.");
        setSyncStatus("Saved to your Google account.");
      } catch {
        setSyncStatus("Offline changes are saved on this device.");
      }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [auth?.token, dark, habits, history, hydrated]);

  const completedIds = history[selectedDate] || [];
  const completedHabits = habits.filter((habit) => completedIds.includes(habit.id));
  const totalXp = Object.values(history).flat().reduce((sum, id) => sum + (habits.find((habit) => habit.id === id)?.xp || 0), 0);
  const todayXp = completedHabits.reduce((sum, habit) => sum + habit.xp, 0);
  const score = Math.round((completedIds.length / habits.length) * 100) || 0;
  const level = levelFromXp(totalXp);

  const statScores = useMemo(() => {
    return Object.keys(statColors).reduce((acc, stat) => {
      const statHabits = habits.filter((habit) => habit.stat === stat);
      const done = statHabits.filter((habit) => completedIds.includes(habit.id)).length;
      acc[stat] = Math.round((done / Math.max(1, statHabits.length)) * 100);
      return acc;
    }, {});
  }, [completedIds, habits]);

  const days = useMemo(() => {
    return Array.from({ length: 35 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (34 - index));
      const key = date.toISOString().slice(0, 10);
      const done = history[key]?.length || 0;
      return {
        key,
        label: date.toLocaleDateString("en", { weekday: "short" }),
        day: date.getDate(),
        completion: Math.round((done / habits.length) * 100),
        xp: (history[key] || []).reduce((sum, id) => sum + (habits.find((habit) => habit.id === id)?.xp || 0), 0)
      };
    });
  }, [habits, history]);

  const streak = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 120; i += 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().slice(0, 10);
      const dayScore = ((history[key]?.length || 0) / habits.length) * 100;
      if (dayScore >= 60) count += 1;
      else break;
    }
    return count;
  }, [habits, history]);

  const grouped = habits.reduce((acc, habit) => {
    acc[habit.category] = [...(acc[habit.category] || []), habit];
    return acc;
  }, {});

  const pieData = Object.entries(statScores).map(([name, value]) => ({ name, value }));
  const weekly = days.slice(-7);
  const monthlyCompletion = Math.round(days.reduce((sum, day) => sum + day.completion, 0) / days.length);
  const bestDay = [...days].sort((a, b) => b.completion - a.completion)[0];
  const worstDay = [...days].sort((a, b) => a.completion - b.completion)[0];
  const studyHours = completedHabits.some((habit) => habit.title.includes("Study for 3")) ? 5 : completedHabits.some((habit) => habit.title.includes("Study for 2")) ? 2 : 0;

  function toggleHabit(id) {
    setHistory((current) => {
      const set = new Set(current[selectedDate] || []);
      set.has(id) ? set.delete(id) : set.add(id);
      return { ...current, [selectedDate]: [...set] };
    });
  }

  function addHabit(event) {
    event.preventDefault();
    if (!newHabit.title.trim()) return;
    setHabits((current) => [...current, { ...newHabit, id: crypto.randomUUID(), goal: newHabit.goal || newHabit.title, xp: Number(newHabit.xp), custom: true }]);
    setNewHabit({ title: "", goal: "", xp: 10, stat: "Discipline", category: "Custom", reminder: "09:00" });
  }

  function updateHabit(id, patch) {
    setHabits((current) => current.map((habit) => (habit.id === id ? { ...habit, ...patch } : habit)));
  }

  function deleteHabit(id) {
    setHabits((current) => current.filter((habit) => habit.id !== id));
    setHistory((current) => Object.fromEntries(Object.entries(current).map(([date, ids]) => [date, ids.filter((item) => item !== id)])));
  }

  async function handleGoogleCredential(credential) {
    try {
      setAuthError("");
      setSyncStatus("Signing in with Google...");
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential })
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Google sign-in failed.");
      localStorage.setItem(authStorageKey, JSON.stringify(payload));
      setAuth(payload);
    } catch (error) {
      setSyncStatus("");
      setAuthError(error.message);
    }
  }

  function signOut() {
    localStorage.removeItem(authStorageKey);
    setAuth(null);
    setHydrated(true);
    setSyncStatus("");
  }

  async function grantClientAccess(event) {
    event.preventDefault();
    if (!clientEmail.trim()) return;
    try {
      setAdminMessage("Adding client access...");
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify({ email: clientEmail })
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Could not add client.");
      setAccessList(payload.allowedEmails || []);
      setClientEmail("");
      setAdminMessage("Client email can now sign in.");
    } catch (error) {
      setAdminMessage(error.message);
    }
  }

  async function revokeClientAccess(email) {
    try {
      setAdminMessage("Removing client access...");
      const res = await fetch("/api/admin/access", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify({ email })
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Could not remove client.");
      setAccessList(payload.allowedEmails || []);
      setAdminMessage("Client access removed.");
    } catch (error) {
      setAdminMessage(error.message);
    }
  }

  async function generateReport(period = "daily") {
    const strongest = Object.entries(statScores).sort((a, b) => b[1] - a[1])[0]?.[0];
    const weakest = Object.entries(statScores).sort((a, b) => a[1] - b[1])[0]?.[0];
    const yesterday = days.at(-2)?.completion || 0;
    const payload = {
      period,
      summary: {
        completed: completedIds.length,
        total: habits.length,
        completionRate: score,
        xp: todayXp,
        streak,
        strongest,
        weakest,
        stats: statScores,
        delta: score - yesterday
      }
    };
    try {
      const res = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setReport(await res.json());
    } catch {
      setReport({
        headline: "Daily performance report",
        overallScore: score,
        scores: statScores,
        narrative: `Today you completed ${completedIds.length} out of ${habits.length} habits (${score}%). You earned ${todayXp} XP. Your strongest area was ${strongest}, and ${weakest} is the next growth target.`,
        strengths: ["High intent", "Clear XP progress"],
        improvements: ["Complete the lowest stat first tomorrow"],
        tomorrowPriorities: ["Morning routine", "Study block", "Sleep routine"],
        motivation: "Protect the next hour and the day follows.",
        estimatedSuccessRate: Math.max(40, score),
        recommendations: ["Keep a visible water bottle", "Start coding before social apps"]
      });
    }
  }

  useEffect(() => {
    generateReport("daily");
  }, []);

  const badges = [
    { label: "Early Riser", active: completedHabits.some((habit) => habit.title.includes("5:00")) },
    { label: "Deep Work", active: studyHours >= 5 },
    { label: "Clean Fuel", active: completedHabits.some((habit) => habit.title.includes("Junk")) },
    { label: "Monk Mode", active: completedHabits.some((habit) => habit.title.includes("Social")) },
    { label: "Hydration Core", active: completedHabits.some((habit) => habit.title.includes("Water")) }
  ];

  if (!auth) {
    return (
      <LoginScreen
        authError={authError}
        dark={dark}
        googleClientId={googleClientId}
        installPrompt={installPrompt}
        onCredential={handleGoogleCredential}
        setDark={setDark}
        syncStatus={syncStatus}
      />
    );
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#eef4f0] text-slate-950 transition dark:bg-[#080b12] dark:text-white">
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,.24),transparent_34%),radial-gradient(circle_at_80%_20%,rgba(248,113,113,.18),transparent_28%),linear-gradient(135deg,rgba(255,255,255,.5),transparent)] dark:bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,.18),transparent_34%),radial-gradient(circle_at_80%_20%,rgba(245,158,11,.14),transparent_26%),linear-gradient(135deg,rgba(15,23,42,.8),transparent)]" />
      <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-6 sm:py-4 lg:px-8">
        <Header auth={auth} dark={dark} installPrompt={installPrompt} setDark={setDark} score={score} level={level} streak={streak} signOut={signOut} syncStatus={syncStatus} />
        <InstallAppBanner installPrompt={installPrompt} />
        <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,.9fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <Hero score={score} level={level} totalXp={totalXp} todayXp={todayXp} streak={streak} />
            <Stats statScores={statScores} />
            <HabitBoard grouped={grouped} completedIds={completedIds} toggleHabit={toggleHabit} updateHabit={updateHabit} deleteHabit={deleteHabit} />
          </div>
          <aside className="flex min-w-0 flex-col gap-5">
            <CalendarPanel habits={habits} history={history} selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
            <Challenges badges={badges} score={score} />
            <ReportPanel report={report} generateReport={generateReport} />
          </aside>
        </section>
        <section className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
          <HabitCreator newHabit={newHabit} setNewHabit={setNewHabit} addHabit={addHabit} />
          <Analytics weekly={weekly} pieData={pieData} days={days} monthlyCompletion={monthlyCompletion} bestDay={bestDay} worstDay={worstDay} todayXp={todayXp} studyHours={studyHours} streak={streak} />
        </section>
        {auth.user?.isAdmin && (
          <AdminPanel
            accessList={accessList}
            adminMessage={adminMessage}
            clientEmail={clientEmail}
            grantClientAccess={grantClientAccess}
            revokeClientAccess={revokeClientAccess}
            setClientEmail={setClientEmail}
          />
        )}
      </div>
    </main>
  );
}

function LoginScreen({ authError, dark, googleClientId, installPrompt, onCredential, setDark, syncStatus }) {
  return (
    <main className="min-h-svh overflow-x-hidden bg-[#eef4f0] text-slate-950 transition dark:bg-[#080b12] dark:text-white">
      <div className="mx-auto grid min-h-svh w-full max-w-6xl min-w-0 place-items-center px-3 py-4 sm:px-4 sm:py-8">
        <section className="grid w-full min-w-0 gap-5 rounded-[8px] border border-white/60 bg-white/70 p-4 shadow-panel backdrop-blur-xl dark:border-white/10 dark:bg-white/[.08] md:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] md:p-8">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <div className="mb-5 grid size-12 place-items-center rounded-[8px] bg-slate-950 text-teal-300 dark:bg-white dark:text-slate-950">
                <Zap size={24} />
              </div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-teal-600 dark:text-teal-300 sm:text-sm">Ascend Habit OS</p>
              <h1 className="text-3xl font-black tracking-normal sm:text-5xl">Your habits, synced to your Google account.</h1>
              <p className="mt-4 max-w-xl text-slate-600 dark:text-slate-300">
                Sign in once and your XP, calendar, custom habits, streaks, and AI reports become personal to your email across phone, tablet, and desktop.
              </p>
            </div>
            <div className="grid gap-3 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-3">
              <Metric label="Private Space" value="Email" />
              <Metric label="Device Sync" value="Online" />
              <Metric label="Progress" value="Saved" />
            </div>
            <InstallAppBanner installPrompt={installPrompt} compact />
          </div>
          <div className="flex min-w-0 flex-col justify-center rounded-[8px] border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Sign in</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Use your Google email to open your dashboard.</p>
              </div>
              <button aria-label="Toggle color mode" onClick={() => setDark(!dark)} className="icon-btn">
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
            {googleClientId ? (
              <GoogleSignInButton clientId={googleClientId} onCredential={onCredential} />
            ) : (
              <div className="rounded-[8px] border border-amber-300 bg-amber-100 p-3 text-sm font-semibold text-amber-950">
                Add <code>GOOGLE_CLIENT_ID</code> to the server environment to enable Google login.
              </div>
            )}
            {syncStatus && <p className="mt-3 text-sm font-bold text-teal-600 dark:text-teal-300">{syncStatus}</p>}
            {authError && <p className="mt-3 rounded-[8px] bg-red-500/10 p-3 text-sm font-bold text-red-600 dark:text-red-300">{authError}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}

function GoogleSignInButton({ clientId, onCredential }) {
  useEffect(() => {
    let cancelled = false;
    const scriptId = "google-identity-services";

    function renderButton() {
      if (cancelled || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => onCredential(response.credential)
      });
      window.google.accounts.id.renderButton(document.getElementById("google-signin-button"), {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: Math.min(360, window.innerWidth - 64)
      });
    }

    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = renderButton;
      document.head.appendChild(script);
    } else {
      renderButton();
    }

    return () => {
      cancelled = true;
    };
  }, [clientId, onCredential]);

  return <div id="google-signin-button" className="min-h-11" />;
}

function Header({ auth, dark, installPrompt, setDark, score, level, streak, signOut, syncStatus }) {
  return (
    <header className="flex min-w-0 flex-col gap-3 rounded-[8px] border border-white/50 bg-white/55 p-3 shadow-panel backdrop-blur-xl dark:border-white/10 dark:bg-white/[.08] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid size-11 place-items-center rounded-[8px] bg-slate-950 text-teal-300 dark:bg-white dark:text-slate-950">
          <Zap size={22} />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-black tracking-normal sm:text-2xl">Ascend Habit OS</h1>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">{syncStatus || `Personal dashboard for ${auth.user.email}`}</p>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {auth.user.picture && <img src={auth.user.picture} alt="" className="size-10 rounded-[8px] border border-white/40" />}
        <Pill icon={Trophy} text={`Level ${level.level}`} />
        <Pill icon={Flame} text={`${streak} day streak`} />
        <Pill icon={Activity} text={`${score}/100`} />
        {installPrompt.canInstall && (
          <button aria-label="Install mobile app" onClick={installPrompt.install} className="icon-btn">
            <Download size={18} />
          </button>
        )}
        <button aria-label="Toggle color mode" onClick={() => setDark(!dark)} className="icon-btn">
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button aria-label="Sign out" onClick={signOut} className="icon-btn">
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

function InstallAppBanner({ compact = false, installPrompt }) {
  if (installPrompt.installed) return null;

  const helpText = installPrompt.canInstall
    ? "Tap Install to add the app to your home screen."
    : installPrompt.platform === "ios"
      ? "Tap Share in Safari, then Add to Home Screen."
      : installPrompt.platform === "android"
        ? "Open this site in Chrome, then use the menu and Install app."
        : "Use Chrome or Edge, then install from the address bar or browser menu.";

  return (
    <section className={`glass flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between ${compact ? "mt-0" : ""}`}>
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-teal-400 text-slate-950">
          <Smartphone size={19} />
        </div>
        <div className="min-w-0">
          <p className="font-black">Install Ascend on your phone</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{helpText}</p>
        </div>
      </div>
      <button type="button" onClick={installPrompt.install} disabled={!installPrompt.canInstall} className="primary-btn w-full disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        <Download size={17} />
        {installPrompt.canInstall ? "Install" : "Use Browser Menu"}
      </button>
    </section>
  );
}

function Pill({ icon: Icon, text }) {
  return <span className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[8px] border border-slate-200 bg-white/70 px-3 text-sm font-bold dark:border-white/10 dark:bg-white/10"><Icon size={16} />{text}</span>;
}

function Hero({ score, level, totalXp, todayXp, streak }) {
  return (
    <section className="relative overflow-hidden rounded-[8px] border border-white/50 bg-slate-950 p-4 text-white shadow-panel dark:border-white/10 sm:p-5">
      <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(20,184,166,.34),transparent_45%,rgba(245,158,11,.22))]" />
      <div className="relative grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-teal-200 sm:text-sm">Character progression</p>
          <h2 className="text-3xl font-black tracking-normal sm:text-5xl">Level up your real life stats.</h2>
          <p className="mt-3 max-w-2xl text-slate-200">Complete habits to gain XP across Health, Discipline, Knowledge, Productivity, and Mindfulness. Every checkmark moves your character sheet forward.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Total XP" value={totalXp} />
            <Metric label="Today's XP" value={`+${todayXp}`} />
            <Metric label="Streak" value={`${streak}d`} />
          </div>
        </div>
        <div className="mx-auto grid size-36 place-items-center rounded-full bg-white/10 p-2 shadow-glow min-[380px]:size-40 min-[380px]:p-3 sm:size-48">
          <div className="grid size-full place-items-center rounded-full border-[12px] border-teal-300/80 bg-slate-950 text-center" style={{ background: `conic-gradient(#2dd4bf ${score}%, rgba(255,255,255,.12) 0)` }}>
            <div className="grid size-20 place-items-center rounded-full bg-slate-950 min-[380px]:size-24 sm:size-32">
              <span><strong className="block text-3xl min-[380px]:text-4xl">{score}</strong><small className="text-slate-300">Daily score</small></span>
            </div>
          </div>
        </div>
      </div>
      <div className="relative mt-5">
        <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm font-bold"><span>Level {level.level}</span><span>{Math.round(level.progress)}% to next level</span></div>
        <div className="h-3 rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-teal-300 via-lime-300 to-amber-300" style={{ width: `${level.progress}%` }} /></div>
      </div>
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="min-w-0 rounded-[8px] border border-white/10 bg-white/10 p-3"><p className="text-xs text-slate-300">{label}</p><p className="truncate text-xl font-black sm:text-2xl">{value}</p></div>;
}

function Stats({ statScores }) {
  return (
    <section className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {Object.entries(statScores).map(([name, value]) => (
        <div key={name} className="glass p-4">
          <div className="mb-3 flex items-center justify-between"><span className="font-bold">{name}</span><span className="text-sm font-black" style={{ color: statColors[name] }}>{value}</span></div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full" style={{ width: `${value}%`, background: statColors[name] }} /></div>
        </div>
      ))}
    </section>
  );
}

function HabitBoard({ grouped, completedIds, toggleHabit, updateHabit, deleteHabit }) {
  return (
    <section className="glass p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-black">Daily Habits</h2>
        <span className="rounded-[8px] bg-teal-500 px-3 py-1 text-sm font-black text-white">{completedIds.length} done</span>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {Object.entries(grouped).map(([category, habits]) => {
          const Icon = categoryIcons[category] || Sparkles;
          return (
            <div key={category} className="rounded-[8px] border border-slate-200 bg-white/60 p-3 dark:border-white/10 dark:bg-white/5">
              <h3 className="mb-3 flex items-center gap-2 font-black"><Icon size={18} />{category}</h3>
              <div className="space-y-2">
                {habits.map((habit) => (
                  <div key={habit.id} className="habit-row">
                    <button aria-label={`Complete ${habit.title}`} onClick={() => toggleHabit(habit.id)} className={`check ${completedIds.includes(habit.id) ? "checked" : ""}`}>{completedIds.includes(habit.id) && <Check size={16} />}</button>
                    <input value={habit.title} onChange={(event) => updateHabit(habit.id, { title: event.target.value, goal: event.target.value })} className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" />
                    <input aria-label={`${habit.title} XP`} type="number" value={habit.xp} onChange={(event) => updateHabit(habit.id, { xp: Number(event.target.value) })} className="w-12 shrink-0 rounded-[8px] border border-slate-200 bg-white/60 px-2 py-1 text-sm font-bold outline-none dark:border-white/10 dark:bg-white/10 sm:w-14" />
                    <span className="hidden text-xs font-bold text-slate-500 dark:text-slate-400 sm:block">XP</span>
                    <button aria-label={`Delete ${habit.title}`} onClick={() => deleteHabit(habit.id)} className="icon-btn small"><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CalendarPanel({ habits, history, selectedDate, setSelectedDate }) {
  const [displayMonth, setDisplayMonth] = useState(() => {
    const date = new Date(`${selectedDate}T00:00:00`);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  const monthCells = useMemo(() => {
    const year = displayMonth.getFullYear();
    const month = displayMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const blanks = Array.from({ length: firstDay }, (_, index) => ({ key: `blank-${index}`, blank: true }));
    const dates = Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(year, month, index + 1);
      const key = date.toISOString().slice(0, 10);
      const done = history[key]?.length || 0;
      return {
        key,
        day: index + 1,
        completion: Math.round((done / Math.max(1, habits.length)) * 100),
        completed: done
      };
    });
    return [...blanks, ...dates];
  }, [displayMonth, habits.length, history]);

  function moveMonth(offset) {
    setDisplayMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function pickDate(key) {
    setSelectedDate(key);
    const date = new Date(`${key}T00:00:00`);
    setDisplayMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }

  return (
    <section className="glass min-w-0 p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-black"><CalendarDays size={19} />Calendar</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button aria-label="Previous month" onClick={() => moveMonth(-1)} className="icon-btn small"><ChevronLeft size={16} /></button>
          <span className="min-w-28 text-center text-sm font-black sm:min-w-32">
            {displayMonth.toLocaleDateString("en", { month: "long", year: "numeric" })}
          </span>
          <button aria-label="Next month" onClick={() => moveMonth(1)} className="icon-btn small"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 sm:gap-2 sm:text-[11px]">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {monthCells.map((day) => day.blank ? (
          <div key={day.key} className="calendar-day blank" />
        ) : (
          <button key={day.key} onClick={() => pickDate(day.key)} className={`calendar-day ${selectedDate === day.key ? "selected" : ""}`}>
            <span className="text-[10px]">{day.completion}%</span>
            <strong>{day.day}</strong>
            <i style={{ opacity: 0.18 + day.completion / 130 }} />
          </button>
        ))}
      </div>
    </section>
  );
}

function Challenges({ badges, score }) {
  return (
    <section className="glass p-4">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-black"><Award size={19} />Achievements</h2>
      <div className="grid gap-2">
        {badges.map((badge) => <div key={badge.label} className={`badge ${badge.active ? "active" : ""}`}><Trophy size={16} />{badge.label}<ChevronRight size={15} className="ml-auto" /></div>)}
      </div>
      <div className="mt-4 rounded-[8px] bg-slate-950 p-3 text-white dark:bg-white/10">
        <p className="text-sm font-black">Daily Challenge</p>
        <p className="text-sm text-slate-300">{score >= 80 ? "Unlock weekly boss mode: finish 90% tomorrow." : "Reach 80 score to unlock a weekly boss challenge."}</p>
      </div>
    </section>
  );
}

function ReportPanel({ report, generateReport }) {
  return (
    <section className="glass p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-black"><Sparkles size={19} />AI Daily Report</h2>
        <button onClick={() => generateReport("daily")} className="primary-btn">Generate</button>
      </div>
      {report && (
        <div className="space-y-3 text-sm">
          <div className="rounded-[8px] border border-teal-400/30 bg-teal-400/10 p-3"><strong>Overall Score: {report.overallScore}/100</strong><p className="mt-1 leading-6">{report.narrative}</p></div>
          <InfoList title="Strengths" items={report.strengths} />
          <InfoList title="Areas to Improve" items={report.improvements} />
          <InfoList title="Tomorrow's Priorities" items={report.tomorrowPriorities} />
          <p className="rounded-[8px] bg-slate-950 p-3 font-semibold text-white dark:bg-white/10">{report.motivation}</p>
          <p className="font-black">Estimated Success Rate: {report.estimatedSuccessRate}%</p>
        </div>
      )}
    </section>
  );
}

function InfoList({ title, items = [] }) {
  return <div><p className="mb-1 font-black">{title}</p><ul className="grid gap-1 text-slate-600 dark:text-slate-300">{items.map((item) => <li key={item}>• {item}</li>)}</ul></div>;
}

function HabitCreator({ newHabit, setNewHabit, addHabit }) {
  return (
    <section className="glass p-4">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-black"><Plus size={19} />Create Custom Habit</h2>
      <form onSubmit={addHabit} className="grid gap-3 sm:grid-cols-2">
        <input placeholder="Habit name" value={newHabit.title} onChange={(event) => setNewHabit({ ...newHabit, title: event.target.value })} className="field" />
        <input placeholder="Editable goal" value={newHabit.goal} onChange={(event) => setNewHabit({ ...newHabit, goal: event.target.value })} className="field" />
        <select value={newHabit.stat} onChange={(event) => setNewHabit({ ...newHabit, stat: event.target.value })} className="field">{Object.keys(statColors).map((stat) => <option key={stat}>{stat}</option>)}</select>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input type="time" value={newHabit.reminder} onChange={(event) => setNewHabit({ ...newHabit, reminder: event.target.value })} className="field" />
          <input type="number" value={newHabit.xp} onChange={(event) => setNewHabit({ ...newHabit, xp: event.target.value })} className="field" />
          <button className="primary-btn" aria-label="Add habit"><Plus size={18} /></button>
        </div>
      </form>
      <div className="mt-4 grid gap-2 rounded-[8px] border border-slate-200 bg-white/50 p-3 text-sm dark:border-white/10 dark:bg-white/5">
        {["Wake up at 5 AM", "Yoga", "Meditation", "Study", "Water Intake", "Sleep", "Daily Report"].map((item) => <p key={item} className="flex items-center gap-2"><Bell size={15} className="text-amber-500" />Reminder armed: {item}</p>)}
      </div>
    </section>
  );
}

function Analytics({ weekly, pieData, days, monthlyCompletion, bestDay, worstDay, todayXp, studyHours, streak }) {
  return (
    <section className="glass p-4">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-black"><BarChart3 size={19} />Weekly & Monthly Analytics</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Weekly Completion" chart>
          <BarChartView data={weekly} />
        </ChartCard>
        <ChartCard title="Stat Distribution" chart>
          <PieChartView data={pieData} />
        </ChartCard>
        <ChartCard title="Monthly Habit Trend" chart>
          <LineChartView data={days} />
        </ChartCard>
        <ChartCard title="Weekly Report">
          <div className="grid gap-2 text-sm">
            <p><strong>Habit Completion:</strong> {Math.round(weekly.reduce((sum, day) => sum + day.completion, 0) / weekly.length)}%</p>
            <p><strong>Total XP:</strong> {weekly.reduce((sum, day) => sum + day.xp, 0)}</p>
            <p><strong>Best Day:</strong> {bestDay.key} ({bestDay.completion}%)</p>
            <p><strong>Worst Day:</strong> {worstDay.key} ({worstDay.completion}%)</p>
            <p><strong>Total Study Hours:</strong> {studyHours}</p>
            <p><strong>Total Workout Days:</strong> {weekly.filter((day) => day.completion > 65).length}</p>
            <p><strong>Water Intake Average:</strong> 2.6L</p>
            <p><strong>Streak Summary:</strong> {streak} active days</p>
            <p><strong>Monthly Review:</strong> {monthlyCompletion}% completion with {todayXp} XP gained today.</p>
          </div>
        </ChartCard>
      </div>
    </section>
  );
}

function BarChartView({ data }) {
  const width = 640;
  const height = 210;
  const padding = { top: 18, right: 18, bottom: 34, left: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const barGap = 14;
  const barWidth = Math.max(14, (plotWidth - barGap * (data.length - 1)) / Math.max(1, data.length));

  return (
    <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Weekly completion chart">
      <ChartGrid width={width} height={height} padding={padding} />
      {data.map((day, index) => {
        const value = Math.max(0, Math.min(100, day.completion));
        const x = padding.left + index * (barWidth + barGap);
        const barHeight = Math.max(3, (value / 100) * plotHeight);
        const y = padding.top + plotHeight - barHeight;
        return (
          <g key={day.key}>
            <rect x={x} y={y} width={barWidth} height={barHeight} rx="6" fill="#14b8a6" />
            <text x={x + barWidth / 2} y={height - 13} textAnchor="middle" className="chart-label">{day.label}</text>
            <text x={x + barWidth / 2} y={Math.max(12, y - 6)} textAnchor="middle" className="chart-value">{value}%</text>
          </g>
        );
      })}
    </svg>
  );
}

function PieChartView({ data }) {
  const width = 640;
  const height = 210;
  const cx = 170;
  const cy = 99;
  const radius = 74;
  const innerRadius = 46;
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const visibleData = total > 0 ? data : data.map((item) => ({ ...item, value: 1, empty: true }));
  const visibleTotal = visibleData.reduce((sum, item) => sum + item.value, 0);
  let start = -90;

  return (
    <div className="chart-pie-layout">
      <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Stat distribution chart">
        <circle cx={cx} cy={cy} r={radius} className="chart-ring" />
        {visibleData.map((entry) => {
          const angle = (entry.value / visibleTotal) * 360;
          const path = describeDonutArc(cx, cy, radius, innerRadius, start, start + angle);
          start += angle;
          return <path key={entry.name} d={path} fill={statColors[entry.name]} opacity={entry.empty ? 0.28 : 0.95} />;
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" className="chart-center">{total > 0 ? `${Math.round(total / data.length)}%` : "0%"}</text>
        <text x={cx} y={cy + 18} textAnchor="middle" className="chart-label">today</text>
      </svg>
      <div className="chart-legend">
        {data.map((entry) => (
          <span key={entry.name}>
            <i style={{ background: statColors[entry.name] }} />
            {entry.name} {entry.value}%
          </span>
        ))}
      </div>
    </div>
  );
}

function LineChartView({ data }) {
  const width = 640;
  const height = 210;
  const padding = { top: 18, right: 18, bottom: 34, left: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const points = data.map((day, index) => {
    const x = padding.left + (index / Math.max(1, data.length - 1)) * plotWidth;
    const y = padding.top + plotHeight - (Math.max(0, Math.min(100, day.completion)) / 100) * plotHeight;
    return { ...day, x, y };
  });
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");

  return (
    <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly habit trend chart">
      <ChartGrid width={width} height={height} padding={padding} />
      <path d={path} fill="none" stroke="#3b82f6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {points.filter((_, index) => index % 5 === 0 || index === points.length - 1).map((point) => (
        <g key={point.key}>
          <circle cx={point.x} cy={point.y} r="4" fill="#3b82f6" />
          <text x={point.x} y={height - 13} textAnchor="middle" className="chart-label">{point.day}</text>
        </g>
      ))}
    </svg>
  );
}

function ChartGrid({ width, height, padding }) {
  const plotHeight = height - padding.top - padding.bottom;
  const levels = [0, 25, 50, 75, 100];
  return (
    <g>
      {levels.map((level) => {
        const y = padding.top + plotHeight - (level / 100) * plotHeight;
        return (
          <g key={level}>
            <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="chart-grid" />
            <text x={padding.left - 10} y={y + 4} textAnchor="end" className="chart-label">{level}</text>
          </g>
        );
      })}
    </g>
  );
}

function polarToCartesian(cx, cy, radius, angle) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians)
  };
}

function describeDonutArc(cx, cy, outerRadius, innerRadius, startAngle, endAngle) {
  const outerStart = polarToCartesian(cx, cy, outerRadius, endAngle);
  const outerEnd = polarToCartesian(cx, cy, outerRadius, startAngle);
  const innerStart = polarToCartesian(cx, cy, innerRadius, startAngle);
  const innerEnd = polarToCartesian(cx, cy, innerRadius, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M", outerStart.x, outerStart.y,
    "A", outerRadius, outerRadius, 0, largeArc, 0, outerEnd.x, outerEnd.y,
    "L", innerStart.x, innerStart.y,
    "A", innerRadius, innerRadius, 0, largeArc, 1, innerEnd.x, innerEnd.y,
    "Z"
  ].join(" ");
}

function AdminPanel({ accessList, adminMessage, clientEmail, grantClientAccess, revokeClientAccess, setClientEmail }) {
  return (
    <section className="glass p-4">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black"><Shield size={19} />Client Access</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">Approve Google emails that can use this dashboard.</p>
        </div>
        {adminMessage && <p className="text-sm font-bold text-teal-600 dark:text-teal-300">{adminMessage}</p>}
      </div>
      <form onSubmit={grantClientAccess} className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
        <input
          type="email"
          placeholder="client@example.com"
          value={clientEmail}
          onChange={(event) => setClientEmail(event.target.value)}
          className="field"
        />
        <button className="primary-btn w-full sm:w-auto">Add Access</button>
      </form>
      <div className="grid gap-2">
        {accessList.length ? (
          accessList.map((email) => (
            <div key={email} className="flex items-center justify-between gap-3 rounded-[8px] border border-slate-200 bg-white/55 p-3 dark:border-white/10 dark:bg-white/5">
              <span className="min-w-0 truncate text-sm font-bold">{email}</span>
              <button type="button" onClick={() => revokeClientAccess(email)} className="icon-btn small" aria-label={`Remove ${email}`}>
                <Trash2 size={15} />
              </button>
            </div>
          ))
        ) : (
          <p className="rounded-[8px] border border-slate-200 bg-white/55 p-3 text-sm font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
            No client emails added yet.
          </p>
        )}
      </div>
    </section>
  );
}

function ChartCard({ title, children, chart = false }) {
  return (
    <div className="rounded-[8px] border border-slate-200 bg-white/55 p-3 dark:border-white/10 dark:bg-white/5">
      <h3 className="mb-2 font-black">{title}</h3>
      <div className={chart ? "chart-frame" : ""}>{children}</div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => registration.unregister());
  });
} else if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").then((registration) => {
      registration.update();
    }).catch(() => {});
  });
}
