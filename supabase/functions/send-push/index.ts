// Sends a phone alert to the golfers who played, when a league admin publishes results
// or a tournament's draw / results are published.
// Two kinds of phones: the golfer web app (web push, needs VAPID_* secrets) and the
// Score Flight Golf iPhone app (Apple push, needs APNS_KEY, APNS_KEY_ID, APNS_TEAM_ID secrets) and the
// Android app (Firebase Cloud Messaging, needs FCM_SERVICE_ACCOUNT: the Firebase service-account JSON).
// Each kind is skipped when its secrets are not set.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const APNS_TOPIC = "com.scoreflightgolf.golfer";   // the iPhone app's bundle ID

// ---- Apple push: a short signed token (ES256) made from the .p8 key, reused for 50 minutes ----
const b64url = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let apnsJwt: { token: string; at: number } | null = null;
async function apnsToken(): Promise<string | null> {
  const p8 = Deno.env.get("APNS_KEY"), kid = Deno.env.get("APNS_KEY_ID"), iss = Deno.env.get("APNS_TEAM_ID");
  if (!p8 || !kid || !iss) return null;
  const now = Math.floor(Date.now() / 1000);
  if (apnsJwt && now - apnsJwt.at < 3000) return apnsJwt.token;
  const der = Uint8Array.from(atob(p8.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ alg: "ES256", kid })));
  const body = b64url(enc.encode(JSON.stringify({ iss, iat: now })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body));
  apnsJwt = { token: `${head}.${body}.${b64url(sig)}`, at: now };
  return apnsJwt.token;
}
// Returns "ok", "gone" (the app was removed or alerts turned off: forget this phone) or "fail"
async function sendApple(sub: { token: string; env?: string }, title: string, body: string, link: string) {
  const jwt = await apnsToken();
  if (!jwt) return "fail";
  const host = sub.env === "sandbox" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
  const r = await fetch(`https://${host}/3/device/${sub.token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${jwt}`, "apns-topic": APNS_TOPIC, "apns-push-type": "alert",
      "apns-priority": "10", "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400),
    },
    body: JSON.stringify({ aps: { alert: { title, body }, sound: "default" }, url: link }),
  });
  if (r.ok) return "ok";
  const why = (await r.json().catch(() => ({}))).reason ?? "";
  if (r.status === 410 || why === "BadDeviceToken" || why === "Unregistered" || why === "DeviceTokenNotForTopic") return "gone";
  console.error("apple push failed", r.status, why);
  return "fail";
}

// ---- Android (Firebase): a Google sign-in token made from the service-account key, reused for 50 minutes ----
let fcmAuth: { token: string; at: number; project: string } | null = null;
async function fcmToken(): Promise<{ token: string; project: string } | null> {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return null;
  const now = Math.floor(Date.now() / 1000);
  if (fcmAuth && now - fcmAuth.at < 3000) return fcmAuth;
  const sa = JSON.parse(raw);
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + body));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${b64url(sig)}` }),
  });
  const j = await r.json();
  if (!j.access_token) { console.error("google sign-in failed", r.status, j.error); return null; }
  fcmAuth = { token: j.access_token, at: now, project: sa.project_id };
  return fcmAuth;
}
async function sendGoogle(sub: { token: string }, title: string, body: string, link: string) {
  const auth = await fcmToken();
  if (!auth) return "fail";
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${auth.project}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${auth.token}`, "content-type": "application/json" },
    body: JSON.stringify({ message: {
      token: sub.token, notification: { title, body }, data: { url: link ?? "" },
      android: { priority: "high", ttl: "86400s", notification: { channel_id: "alerts", sound: "default" } },
    } }),
  });
  if (r.ok) return "ok";
  const err = await r.json().catch(() => ({}));
  const code = err?.error?.details?.find((d: { errorCode?: string }) => d.errorCode)?.errorCode ?? err?.error?.status;
  if (r.status === 404 || code === "UNREGISTERED") return "gone";
  console.error("google push failed", r.status, code);
  return "fail";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { leagueId: lidIn, tournamentId, code, golferIds, title, body, url: link } = await req.json();
    let leagueId = lidIn;
    if (tournamentId) {
      // A tournament: the league admin, or the tournament manager with the tournament's access code
      const { data: ok } = await asCaller.rpc("tourn_ok", { tid: tournamentId, code: code ?? "" });
      if (!ok) return json({ error: "not allowed" }, 403);
      const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { data: t } = await svc.from("tournaments").select("league_id").eq("id", tournamentId).single();
      leagueId = t?.league_id;
    } else {
      const { data: isOwner } = await asCaller.rpc("is_owner", { lid: leagueId });
      if (!isOwner) return json({ error: "not allowed" }, 403);
    }

    const vapid = Deno.env.get("VAPID_PRIVATE_KEY");
    if (vapid) webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, vapid);
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: subs, error } = await db.from("push_subs").select("endpoint, sub")
      .eq("league_id", leagueId).in("golfer_id", golferIds ?? []);
    if (error) throw error;

    let sent = 0, failed = 0;
    const gone: string[] = [];
    await Promise.all((subs ?? []).map(async (s) => {
      try {
        if (s.sub?.kind === "apns" || s.sub?.kind === "fcm") {   // the iPhone or Android app
          const r = s.sub.kind === "apns" ? await sendApple(s.sub, title, body, link) : await sendGoogle(s.sub, title, body, link);
          if (r === "ok") sent++; else { failed++; if (r === "gone") gone.push(s.endpoint); }
          return;
        }
        if (!vapid) { failed++; return; }
        await webpush.sendNotification(s.sub, JSON.stringify({ title, body, url: link }), { TTL: 86400 });
        sent++;
      } catch (e) {
        failed++;
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint); // phone turned alerts off
      }
    }));
    if (gone.length) await db.from("push_subs").delete().in("endpoint", gone); // all leagues: the phone is gone
    return json({ sent, failed, removed: gone.length });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
