// Club subscriptions with Stripe (LIVE site only). A club pays first; its login is made after payment.
//   start  (no login)  -> club name + email + plan: a Stripe page (14-day free trial, card up front)
//   finish (no login)  -> after paying: the club chooses a password; makes the login + club, returns the email
//   status (signed in) -> reads the login's subscription from Stripe, saves it in club_subs
//   checkout (signed in) -> renew a lapsed subscription
//   portal (signed in) -> Stripe's page to change the card or cancel
// Needs the secret STRIPE_SECRET_KEY (entered by the owner in Supabase; never in this repo).
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const PLANS: Record<string, { amount: number; interval: string }> = {
  month: { amount: 4950, interval: "month" },   // $49.50 CAD a month
  year: { amount: 49500, interval: "year" },    // $495 CAD a year
};
const SITES = ["https://scoreflightgolf.com", "https://scoreflight.ca"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function stripe(path: string, params: Record<string, string> = {}, method = "POST") {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe is not connected yet");
  const body = new URLSearchParams(params).toString();
  const r = await fetch("https://api.stripe.com/v1/" + path + (method === "GET" && body ? "?" + body : ""), {
    method,
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : body,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || "Stripe error");
  return d;
}
const priceParams = (p: { amount: number; interval: string }) => ({
  "line_items[0][quantity]": "1",
  "line_items[0][price_data][currency]": "cad",
  "line_items[0][price_data][unit_amount]": String(p.amount),
  "line_items[0][price_data][recurring][interval]": p.interval,
  "line_items[0][price_data][product_data][name]": "Score Flight",
});
const RANK: Record<string, number> = { active: 5, trialing: 4, past_due: 3, unpaid: 2, incomplete: 1 };
const periodEnd = (sub: any) => {
  const e = sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end;
  return e ? new Date(e * 1000).toISOString() : null;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { action, plan, site: siteIn, club, email: emailIn, session, password } = await req.json();
    const site = SITES.includes(siteIn) ? siteIn : SITES[0];

    // ---- new club, not signed in: pay first ----
    if (action === "start") {
      const p = PLANS[plan];
      const name = String(club ?? "").trim().slice(0, 80), email = String(emailIn ?? "").trim().toLowerCase();
      if (!p) return json({ error: "unknown plan" }, 400);
      if (!name) return json({ error: "Please type your club's name." }, 400);
      if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "Please type a valid email address." }, 400);
      const { data: taken } = await db.rpc("login_exists", { e: email });
      if (taken) return json({ error: "That email already has a Score Flight login. Please sign in instead." }, 409);
      const c = await stripe("customers", { email, name, "metadata[club_name]": name });
      const s = await stripe("checkout/sessions", {
        mode: "subscription", customer: c.id, ...priceParams(p),
        "metadata[club_name]": name, "metadata[email]": email,
        "subscription_data[metadata][club_name]": name,
        "subscription_data[trial_period_days]": "14",   // 14 days free; card taken now, first charge after the trial
        success_url: site + "/admin.html?signup={CHECKOUT_SESSION_ID}",
        cancel_url: site + "/admin.html?cancelled=1#signup",
      });
      return json({ url: s.url });
    }

    if (action === "finish") {
      if (!/^cs_[A-Za-z0-9_]+$/.test(String(session ?? ""))) return json({ error: "bad link" }, 400);
      if (String(password ?? "").length < 8) return json({ error: "The password needs at least 8 characters." }, 400);
      const s = await stripe("checkout/sessions/" + session + "?expand[]=subscription", {}, "GET");
      if (s.status !== "complete" || !s.subscription) return json({ error: "This payment isn't complete." }, 402);
      const sub = s.subscription;
      const email = String(s.metadata?.email || s.customer_details?.email || "").toLowerCase();
      const name = String(s.metadata?.club_name || "My club");
      // one login per payment: if this subscription already has a login, it's done
      const { data: used } = await db.from("club_subs").select("user_id").eq("stripe_sub", sub.id).maybeSingle();
      if (used) return json({ error: "Your club is already set up. Please sign in.", email }, 409);
      const { data: made, error: ce } = await db.auth.admin.createUser({
        email, password: String(password), email_confirm: true, user_metadata: { club_name: name },
      });
      if (ce || !made?.user) return json({ error: ce?.message || "Could not make the login." }, 400);
      const uid = made.user.id;
      const { error: ue } = await db.from("club_subs").upsert({
        user_id: uid, stripe_customer: s.customer, stripe_sub: sub.id, status: sub.status,
        plan: sub.items?.data?.[0]?.price?.recurring?.interval ?? null, current_period_end: periodEnd(sub),
        updated_at: new Date().toISOString(),
      });
      if (ue) console.error("club_subs save failed", ue.message);
      await stripe("customers/" + s.customer, { "metadata[user_id]": uid });
      const { error: le } = await db.rpc("create_league_for", { uid, league_name: name });
      if (le) return json({ error: "Your login is made, but the club could not be: " + le.message, email }, 500);
      return json({ email });
    }

    // ---- signed in ----
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const got = token ? await db.auth.getUser(token) : null;
    const user = got?.data?.user;
    if (!user) return json({ error: "not signed in" }, 401);
    const { data: owner } = await db.from("app_owners").select("user_id").eq("user_id", user.id).maybeSingle();
    const { data: row } = await db.from("club_subs").select("*").eq("user_id", user.id).maybeSingle();

    if (action === "status") {
      let customer = row?.stripe_customer;
      if (!customer && user.email) {   // record missing: find the club's Stripe customer by its email
        const cs = await stripe("customers", { email: user.email, limit: "10" }, "GET");
        for (const c of cs.data || []) {
          const ss = await stripe("subscriptions", { customer: c.id, status: "all", limit: "1" }, "GET");
          if (ss.data?.length) { customer = c.id; break; }
        }
      }
      if (!customer) return json({ status: "none", owner: !!owner });
      const subs = await stripe("subscriptions", { customer, status: "all", limit: "20" }, "GET");
      const best = (subs.data || []).sort((a: any, b: any) => (RANK[b.status] || 0) - (RANK[a.status] || 0) || b.created - a.created)[0];
      const upd = {
        user_id: user.id, stripe_customer: customer, stripe_sub: best?.id ?? null,
        status: best?.status ?? "none", plan: best?.items?.data?.[0]?.price?.recurring?.interval ?? null,
        current_period_end: periodEnd(best), updated_at: new Date().toISOString(),
      };
      const { error: ue } = await db.from("club_subs").upsert(upd);
      if (ue) console.error("club_subs save failed", ue.message);
      return json({ status: upd.status, plan: upd.plan, renews: upd.current_period_end, cancelling: !!best?.cancel_at_period_end, owner: !!owner });
    }

    if (action === "checkout") {   // renew
      const p = PLANS[plan];
      if (!p) return json({ error: "unknown plan" }, 400);
      let customer = row?.stripe_customer;
      if (!customer) {
        const c = await stripe("customers", { email: user.email ?? "", "metadata[user_id]": user.id });
        customer = c.id;
        await db.from("club_subs").upsert({ user_id: user.id, stripe_customer: customer, status: row?.status ?? "none" });
      }
      const s = await stripe("checkout/sessions", {
        mode: "subscription", customer, client_reference_id: user.id, ...priceParams(p),
        success_url: site + "/admin.html?paid=1", cancel_url: site + "/admin.html?paid=0",
      });
      return json({ url: s.url });
    }

    if (action === "portal") {
      if (!row?.stripe_customer) return json({ error: "no subscription" }, 400);
      const s = await stripe("billing_portal/sessions", { customer: row.stripe_customer, return_url: site + "/admin.html" });
      return json({ url: s.url });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
