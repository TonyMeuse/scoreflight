// The pro shop's login (email + password), made and managed by the club's admin in Setup.
//   set    {leagueId, email, password} -> make it, or change its email/password (signs the old one out everywhere)
//   remove {leagueId}                  -> the pro shop can no longer sign in
// The email can be the club's own (the admin's) or a different one; the password must not be the admin's.
// Behind the scenes the login is kept under a private address made from that email (shopAddress, same rule in
// proshop.html), so it never collides with an admin or golfer login using the same email.
// Only the club's owner can call it. Deploy with "Verify JWT" off: the login is checked here.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const TAKEN = "Another club's pro shop already uses that email. Please use a different one.";
async function shopAddress(email: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase())));
  return "shop-" + [...h].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40) + "@proshop.scoreflightgolf.com";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me } = await db.auth.getUser(token);
    if (!me?.user) return json({ error: "Please sign in again." }, 401);
    const { action, leagueId, email: emailIn, password: pwIn } = await req.json();
    const { data: lg, error: lgErr } = await db.from("leagues").select("id").eq("id", String(leagueId ?? "")).eq("owner", me.user.id).maybeSingle();
    if (lgErr || !lg) return json({ error: "not allowed" }, 403);

    const { data: cur, error: curErr } = await db.from("shop_logins").select("user_id,email").eq("league_id", lg.id).maybeSingle();
    if (curErr) throw curErr;
    // Deleting a login deletes what it owns, so never delete one that also has a club or a golfer account.
    const inUse = async (uid: string) => {
      const [a, b] = await Promise.all([
        db.from("leagues").select("id").eq("owner", uid).limit(1),
        db.from("golfer_accounts").select("user_id").eq("user_id", uid).limit(1)]);
      if (a.error || b.error) throw (a.error || b.error);
      return !!(a.data!.length || b.data!.length);
    };
    const drop = async (uid: string) => {
      const { error } = await db.from("shop_logins").delete().eq("league_id", lg.id).eq("user_id", uid);
      if (error) throw error;                       // from here on that login opens nothing
      if (!(await inUse(uid))) { const r = await db.auth.admin.deleteUser(uid); if (r.error) throw r.error; }
    };

    if (action === "remove") { if (cur) await drop(cur.user_id); return json({ ok: true }); }
    if (action !== "set") return json({ error: "unknown action" }, 400);

    const email = String(emailIn ?? "").trim().toLowerCase(), password = String(pwIn ?? "");
    if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "Please type a valid email address." }, 400);
    if (password.length < 8) return json({ error: "The password needs at least 8 characters." }, 400);

    // never the admin's password: whoever has the pro shop password must not be able to open Admin
    const probe = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } });
    const t0 = await probe.auth.signInWithPassword({ email: me.user.email!, password });
    if (!t0.error) { await probe.auth.signOut({ scope: "local" }); return json({ error: "That is your Admin password. Please choose a different password for the pro shop." }, 400); }
    if (t0.error.code !== "invalid_credentials" && !/invalid login/i.test(t0.error.message)) throw t0.error;   // could not check: don't save

    const same = !!cur && cur.email === email;
    if (same) {
      if (await inUse(cur!.user_id)) return json({ error: TAKEN }, 409);
      const t = await db.auth.admin.updateUserById(cur!.user_id, { password });   // is the password acceptable? (before removing anything)
      if (t.error) return json({ error: t.error.message }, 400);
      await drop(cur!.user_id);                     // a brand-new login, so computers signed in with the old password are out
    }
    const { data: made, error } = await db.auth.admin.createUser({ email: await shopAddress(email), password, email_confirm: true });
    if (error || !made?.user) return json({ error: /already|exists/i.test(error?.message || "") ? TAKEN : (error?.message || "Could not make the login.") }, 400);
    if (cur && !same) await drop(cur.user_id);
    const ins = await db.from("shop_logins").insert({ league_id: lg.id, user_id: made.user.id, email });
    if (ins.error) { await db.auth.admin.deleteUser(made.user.id); throw ins.error; }
    return json({ ok: true, email });
  } catch (e) {
    console.error(e);
    return json({ error: "Could not save the pro shop login. Please try again." }, 500);
  }
});
