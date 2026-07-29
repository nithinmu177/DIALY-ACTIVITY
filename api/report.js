import { openAiReport } from "./_shared.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const { period, summary } = req.body || {};
  res.status(200).json(await openAiReport({ period, summary }));
}
