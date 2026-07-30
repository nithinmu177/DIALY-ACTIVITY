import { addAllowedEmail, adminEmails, allAllowedEmails, hasAccessStore, readSession, removeAllowedEmail } from "../_shared.js";

export default async function handler(req, res) {
  const user = readSession(req);
  if (!user) return res.status(401).json({ error: "Sign in again to sync this dashboard." });
  if (!user.isAdmin) return res.status(403).json({ error: "Admin access required." });

  if (req.method === "GET") {
    return res.status(200).json({ adminEmails: adminEmails(), allowedEmails: await allAllowedEmails(), canWriteAccess: hasAccessStore() });
  }

  if (!hasAccessStore()) {
    return res.status(501).json({ error: "Connect Vercel KV/Upstash storage to add client emails from this page." });
  }

  if (req.method === "POST") {
    return res.status(200).json({ allowedEmails: await addAllowedEmail(req.body?.email) });
  }

  if (req.method === "DELETE") {
    return res.status(200).json({ allowedEmails: await removeAllowedEmail(req.body?.email) });
  }

  res.status(405).json({ error: "Method not allowed." });
}
