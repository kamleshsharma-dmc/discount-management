import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const sessionCookieName = "discount_admin_session";
const sessionDurationMs = 8 * 60 * 60 * 1000;
const sessions = new Map();

function hashValue(value) {
  return createHash("sha256").update(value).digest();
}

function valuesMatch(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") {
    return false;
  }
  return timingSafeEqual(hashValue(provided), hashValue(expected));
}

function readSessionToken(req) {
  const cookiePrefix = `${sessionCookieName}=`;
  const cookie = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookiePrefix));
  return cookie ? cookie.slice(cookiePrefix.length) : "";
}

function sessionCookie(token, maxAge) {
  const sameSite = process.env.NODE_ENV === "production" ? "None" : "Strict";
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${sessionCookieName}=${token}; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`;
}

export function loginAdmin(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const expectedUsername = process.env.ADMIN_USER;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedUsername || !expectedPassword) {
    return res.status(503).json({ error: "Admin login is not configured on the server." });
  }

  const { username, password } = req.body || {};
  const usernameMatches = valuesMatch(username, expectedUsername);
  const passwordMatches = valuesMatch(password, expectedPassword);
  if (!usernameMatches || !passwordMatches) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  const token = randomBytes(32).toString("hex");
  sessions.set(hashValue(token).toString("hex"), {
    expiresAt: Date.now() + sessionDurationMs,
    username,
  });
  res.setHeader("Set-Cookie", sessionCookie(token, sessionDurationMs / 1000));
  return res.json({ authenticated: true, username });
}

export function getAdminSession(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.json({ authenticated: true, username: req.adminUsername });
}

export function logoutAdmin(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const token = readSessionToken(req);
  if (token) sessions.delete(hashValue(token).toString("hex"));
  res.setHeader("Set-Cookie", sessionCookie("", 0));
  return res.status(204).end();
}

export function requireAdminSession(req, res, next) {
  const token = readSessionToken(req);
  const sessionKey = token ? hashValue(token).toString("hex") : "";
  const session = sessions.get(sessionKey);

  if (!session || session.expiresAt <= Date.now()) {
    if (sessionKey) sessions.delete(sessionKey);
    res.setHeader("Cache-Control", "no-store");
    return res.status(401).json({ error: "Authentication required." });
  }

  req.adminUsername = session.username;
  return next();
}
