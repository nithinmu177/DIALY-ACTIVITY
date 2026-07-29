import { googleClientId } from "./_shared.js";

export default function handler(_req, res) {
  res.status(200).json({ googleClientId: googleClientId() });
}
