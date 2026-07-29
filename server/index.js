import express from "express";
import OpenAI from "openai";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const app = express();
const port = process.env.PORT || 4177;
app.use(express.json({ limit: "1mb" }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "users.json");
const accessFile = path.join(dataDir, "access.json");
const distDir = path.join(__dirname, "..", "dist");
const sessions = new Map();

async function loadDotEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  try {
    const content = await fs.readFile(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function readUsers() {
  try {
    return JSON.parse(await fs.readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

async function writeUsers(users) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(dataFile, JSON.stringify(users, null, 2));
}

async function readAccess() {
  try {
    return JSON.parse(await fs.readFile(accessFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { allowedEmails: [] };
    throw error;
  }
}

async function writeAccess(access) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(accessFile, JSON.stringify(access, null, 2));
}

function normalizeEmail(email = "") {
  return email.trim().toLowerCase();
}

function adminEmails() {
  return ["munithin177@gmail.com", ...(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean)];
}

function isAdminEmail(email) {
  return adminEmails().includes(normalizeEmail(email));
}

async function isAllowedEmail(email) {
  if (isAdminEmail(email)) return true;
  const access = await readAccess();
  return access.allowedEmails.map(normalizeEmail).includes(normalizeEmail(email));
}

function publicUser(user) {
  return {
    email: user.email,
    name: user.name,
    picture: user.picture,
    isAdmin: Boolean(user.isAdmin)
  };
}

function googleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID || "";
  return id.includes("your-google-oauth-web-client-id") ? "" : id;
}

function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const session = sessions.get(token);
  if (!session) {
    return res.status(401).json({ error: "Sign in again to sync this dashboard." });
  }
  req.user = session;
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

function localReport({ period = "daily", summary = {} }) {
  const completion = Math.round(summary.completionRate || 0);
  const completed = summary.completed || 0;
  const total = summary.total || 0;
  const strongest = summary.strongest || "Discipline";
  const weakest = summary.weakest || "Consistency";
  const xp = summary.xp || 0;
  const delta = summary.delta || 0;
  const success = Math.min(98, Math.max(35, Math.round(completion * 0.72 + (summary.streak || 0) * 3)));
  return {
    generatedBy: "local-insight-engine",
    headline: `${period[0].toUpperCase()}${period.slice(1)} performance report`,
    overallScore: completion,
    scores: {
      Discipline: summary.stats?.Discipline || completion,
      Health: summary.stats?.Health || Math.max(0, completion - 7),
      Learning: summary.stats?.Knowledge || Math.min(100, completion + 5),
      Productivity: summary.stats?.Productivity || completion,
      Consistency: summary.stats?.Mindfulness || Math.max(0, completion - 4)
    },
    narrative: `Today you completed ${completed} out of ${total} habits (${completion}%). You earned ${xp} XP and kept your growth loop active. Your strongest area was ${strongest}, while ${weakest} needs the cleanest next push. Compared to yesterday, your productivity ${delta >= 0 ? "improved" : "dropped"} by ${Math.abs(delta)}%. Keep the routine tight and protect the habits that compound into your monthly goals.`,
    strengths: [`Strong ${strongest.toLowerCase()} execution`, "Visible XP progress", "Consistent character-stat growth"],
    improvements: [`Give ${weakest.toLowerCase()} one non-negotiable slot`, "Finish water and journal checks earlier", "Reduce late-day screen drift"],
    tomorrowPriorities: ["Wake at 5:00 AM", "Complete study/coding block before distractions", "Close the day with journal and sleep routine"],
    motivation: "Small wins are not small when they repeat. Stack another clean day and your baseline moves up.",
    estimatedSuccessRate: success,
    recommendations: ["Pin the hardest habit to the first 90 minutes", "Pair water intake with meals", "Review missed habits before planning tomorrow"]
  };
}

await loadDotEnv();

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/config", (_req, res) => {
  res.json({ googleClientId: googleClientId() });
});

app.post("/api/auth/google", async (req, res) => {
  const { credential } = req.body || {};
  if (!credential) {
    return res.status(400).json({ error: "Missing Google credential." });
  }

  try {
    const verifyUrl = new URL("https://oauth2.googleapis.com/tokeninfo");
    verifyUrl.searchParams.set("id_token", credential);
    const verifyResponse = await fetch(verifyUrl);
    const profile = await verifyResponse.json();

    if (!verifyResponse.ok || !profile.email || profile.aud !== googleClientId()) {
      return res.status(401).json({ error: "Google sign-in could not be verified." });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const user = {
      email: normalizeEmail(profile.email),
      name: profile.name || profile.email.split("@")[0],
      picture: profile.picture || "",
      sub: profile.sub,
      isAdmin: isAdminEmail(profile.email)
    };

    if (!(await isAllowedEmail(user.email))) {
      return res.status(403).json({ error: "This email is not approved yet. Ask the admin to add access." });
    }

    sessions.set(token, user);
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    res.status(503).json({ error: "Google verification is unavailable right now.", detail: error.message });
  }
});

app.get("/api/me", requireAuth, (_req, res) => {
  res.json({ user: publicUser(_req.user) });
});

app.get("/api/admin/access", requireAuth, requireAdmin, async (_req, res) => {
  const access = await readAccess();
  res.json({ adminEmails: adminEmails(), allowedEmails: access.allowedEmails || [] });
});

app.post("/api/admin/access", requireAuth, requireAdmin, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Enter a valid client email." });
  }
  const access = await readAccess();
  const allowed = new Set((access.allowedEmails || []).map(normalizeEmail));
  allowed.add(email);
  const nextAccess = { allowedEmails: [...allowed].sort() };
  await writeAccess(nextAccess);
  res.json(nextAccess);
});

app.delete("/api/admin/access", requireAuth, requireAdmin, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const access = await readAccess();
  const nextAccess = {
    allowedEmails: (access.allowedEmails || []).map(normalizeEmail).filter((item) => item !== email)
  };
  await writeAccess(nextAccess);
  res.json(nextAccess);
});

app.get("/api/state", requireAuth, async (req, res) => {
  const users = await readUsers();
  res.json({ state: users[req.user.email]?.state || null });
});

app.put("/api/state", requireAuth, async (req, res) => {
  const { state } = req.body || {};
  if (!state || !Array.isArray(state.habits) || typeof state.history !== "object") {
    return res.status(400).json({ error: "Invalid dashboard state." });
  }
  const users = await readUsers();
  users[req.user.email] = {
    profile: publicUser(req.user),
    state,
    updatedAt: new Date().toISOString()
  };
  await writeUsers(users);
  res.json({ ok: true, updatedAt: users[req.user.email].updatedAt });
});

app.post("/api/report", async (req, res) => {
  const { period, summary } = req.body || {};
  if (!process.env.OPENAI_API_KEY) {
    return res.json(localReport({ period, summary }));
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Create concise JSON habit performance reports for a game-inspired personal growth dashboard. Return only valid JSON with headline, overallScore, scores, narrative, strengths, improvements, tomorrowPriorities, motivation, estimatedSuccessRate, recommendations."
        },
        {
          role: "user",
          content: JSON.stringify({ period, summary })
        }
      ]
    });
    res.json(JSON.parse(response.choices[0].message.content));
  } catch (error) {
    res.status(200).json({ ...localReport({ period, summary }), generatedBy: "fallback-after-openai-error", error: error.message });
  }
});

app.use(express.static(distDir));

app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

app.listen(port, () => {
  console.log(`Habit AI server running on http://0.0.0.0:${port}`);
});
