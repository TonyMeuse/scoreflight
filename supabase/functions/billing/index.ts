// Club subscriptions with Stripe (LIVE site only). One function, three actions:
//   checkout -> a Stripe payment page for the signed-in login (monthly or yearly)
//   status   -> reads the login's subscription from Stripe, saves it in club_subs, returns it
//   portal   -> Stripe's page where a club updates its card or cancels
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

const RANK: Record<string, number> = { active: 5, trialing: 4, past_due: 3, unpaid: 2, incomplete: 1 };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const got = token ? await db.auth.getUser(token) : null;
    const user = got?.data?.user;
    if (!user) return json({ error: "not signed in", why: got?.error?.message ?? "no token", keys: [!!Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), !!Deno.env.get("SUPABASE_SECRET_KEYS")] }, 401);
    const { action, plan, site: siteIn } = await req.json();
    const site = SITES.includes(siteIn) ? siteIn : SITES[0];
    const { data: owner } = await db.from("app_owners").select("user_id").eq("user_id", user.id).maybeSingle();
    const { data: row } = await db.from("club_subs").select("*").eq("user_id", user.id).maybeSingle();

    if (action === "status") {
      if (!row?.stripe_customer) return json({ status: "none", owner: !!owner });
      const subs = await stripe("subscriptions", { customer: row.stripe_customer, status: "all", limit: "20" }, "GET");
      const best = (subs.data || []).sort((a: any, b: any) => (RANK[b.status] || 0) - (RANK[a.status] || 0) || b.created - a.created)[0];
      const end = best ? (best.current_period_end ?? best.items?.data?.[0]?.current_period_end) : null;
      const upd = {
        user_id: user.id, stripe_customer: row.stripe_customer, stripe_sub: best?.id ?? null,
        status: best?.status ?? "none", plan: best?.items?.data?.[0]?.price?.recurring?.interval ?? null,
        current_period_end: end ? new Date(end * 1000).toISOString() : null, updated_at: new Date().toISOString(),
      };
      await db.from("club_subs").upsert(upd);
      return json({ status: upd.status, plan: upd.plan, renews: upd.current_period_end, cancelling: !!best?.cancel_at_period_end, owner: !!owner });
    }

    if (action === "checkout") {
      const p = PLANS[plan];
      if (!p) return json({ error: "unknown plan" }, 400);
      let customer = row?.stripe_customer;
      if (!customer) {
        const c = await stripe("customers", { email: user.email ?? "", "metadata[user_id]": user.id,
          "metadata[club_name]": String(user.user_metadata?.club_name ?? "") });
        customer = c.id;
        await db.from("club_subs").upsert({ user_id: user.id, stripe_customer: customer, status: row?.status ?? "none" });
      }
      const s = await stripe("checkout/sessions", {
        mode: "subscription", customer, client_reference_id: user.id,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "cad",
        "line_items[0][price_data][unit_amount]": String(p.amount),
        "line_items[0][price_data][recurring][interval]": p.interval,
        "line_items[0][price_data][product_data][name]": "Score Flight",
        "subscription_data[metadata][user_id]": user.id,
        success_url: site + "/admin.html?paid=1",
        cancel_url: site + "/admin.html?paid=0",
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
