import crypto from "crypto";
import OpenAI from "openai";

export function normalizeEmail(email = "") {
  return email.trim().toLowerCase();
}

export function googleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "";
  return id.includes("your-google-oauth-web-client-id") ? "" : id;
}

export function adminEmails() {
  return [...new Set(["munithin177@gmail.com", ...(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean)])];
}

export function allowedEmails() {
  return (process.env.ALLOWED_EMAILS || "")
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean);
}

export function isAdminEmail(email) {
  return adminEmails().includes(normalizeEmail(email));
}

function redisConfig() {
  return {
    url:
      process.env.KV_REST_API_URL ||
      process.env.STORAGE_KV_REST_API_URL ||
      process.env.KV_REST_API_URL_KV_REST_API_URL ||
      process.env.UPSTASH_REDIS_REST_URL ||
      "",
    token:
      process.env.KV_REST_API_TOKEN ||
      process.env.STORAGE_KV_REST_API_TOKEN ||
      process.env.KV_REST_API_URL_KV_REST_API_TOKEN ||
      process.env.UPSTASH_REDIS_REST_TOKEN ||
      ""
  };
}

export function hasAccessStore() {
  const { url, token } = redisConfig();
  return Boolean(url && token);
}

async function redisCommand(command, ...args) {
  const { url, token } = redisConfig();
  if (!url || !token) return null;
  const encoded = [command, ...args].map((part) => encodeURIComponent(part)).join("/");
  const response = await fetch(`${url}/${encoded}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Access store request failed.");
  return payload.result;
}

export async function storedAllowedEmails() {
  const result = await redisCommand("smembers", "allowed_emails");
  return Array.isArray(result) ? result.map(normalizeEmail).filter(Boolean).sort() : [];
}

export async function addAllowedEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes("@")) throw new Error("Enter a valid client email.");
  await redisCommand("sadd", "allowed_emails", normalized);
  return storedAllowedEmails();
}

export async function removeAllowedEmail(email) {
  await redisCommand("srem", "allowed_emails", normalizeEmail(email));
  return storedAllowedEmails();
}

export async function allAllowedEmails() {
  return [...new Set([...allowedEmails(), ...(await storedAllowedEmails())])].sort();
}

export async function isAllowedEmail(email) {
  const normalized = normalizeEmail(email);
  return isAdminEmail(normalized) || (await allAllowedEmails()).includes(normalized);
}

export function publicUser(user) {
  return {
    email: user.email,
    name: user.name,
    picture: user.picture,
    isAdmin: Boolean(user.isAdmin)
  };
}

function tokenSecret() {
  return process.env.SESSION_SECRET || process.env.GOOGLE_CLIENT_ID || "local-dev-session-secret";
}

export function createSessionToken(user) {
  const payload = Buffer.from(JSON.stringify({ user: publicUser(user), exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })).toString("base64url");
  const signature = crypto.createHmac("sha256", tokenSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readSession(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = crypto.createHmac("sha256", tokenSecret()).update(payload).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  if (!session.user || session.exp < Date.now()) return null;
  return session.user;
}

export function localReport({ period = "daily", summary = {} }) {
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

export async function openAiReport({ period, summary }) {
  if (!process.env.OPENAI_API_KEY) return localReport({ period, summary });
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
    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    return { ...localReport({ period, summary }), generatedBy: "fallback-after-openai-error", error: error.message };
  }
}
