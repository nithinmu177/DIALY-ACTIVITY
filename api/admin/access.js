import { adminEmails, allowedEmails, readSession } from "../_shared.js";

export default function handler(req, res) {
  const user = readSession(req);
  if (!user) return res.status(401).json({ error: "Sign in again to sync this dashboard." });
  if (!user.isAdmin) return res.status(403).json({ error: "Admin access required." });

  if (req.method === "GET") {
    return res.status(200).json({ adminEmails: adminEmails(), allowedEmails: allowedEmails() });
  }

  res.status(501).json({ error: "On Vercel, add client emails with the ALLOWED_EMAILS environment variable." });
}
