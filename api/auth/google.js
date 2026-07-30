import { createSessionToken, googleClientId, isAllowedEmail, isAdminEmail, normalizeEmail, publicUser } from "../_shared.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  const { credential } = req.body || {};
  if (!credential) return res.status(400).json({ error: "Missing Google credential." });

  try {
    const verifyUrl = new URL("https://oauth2.googleapis.com/tokeninfo");
    verifyUrl.searchParams.set("id_token", credential);
    const verifyResponse = await fetch(verifyUrl);
    const profile = await verifyResponse.json();

    if (!verifyResponse.ok || !profile.email || profile.aud !== googleClientId()) {
      return res.status(401).json({ error: "Google sign-in could not be verified." });
    }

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

    res.status(200).json({ token: createSessionToken(user), user: publicUser(user) });
  } catch (error) {
    res.status(503).json({ error: "Google verification is unavailable right now.", detail: error.message });
  }
}
