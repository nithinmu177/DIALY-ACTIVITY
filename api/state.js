import { readSession } from "./_shared.js";

export default function handler(req, res) {
  const user = readSession(req);
  if (!user) return res.status(401).json({ error: "Sign in again to sync this dashboard." });

  if (req.method === "GET") return res.status(200).json({ state: null });
  if (req.method === "PUT") return res.status(200).json({ ok: true, updatedAt: new Date().toISOString() });

  res.status(405).json({ error: "Method not allowed." });
}
