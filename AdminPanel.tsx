"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errMsg, safeUrl } from "@/lib/queries";
import { uploadMedia } from "@/lib/upload";
import { fmtPkr } from "@/lib/config";
import type { Ad } from "@/lib/types";
import { useMe } from "./MeProvider";
import { Avatar, ErrorBox, Spinner } from "./ui";

type Tab = "stats" | "users" | "posts" | "reports" | "ads" | "premium" | "coins" | "payouts";
const TABS: Tab[] = ["stats", "users", "posts", "reports", "ads", "premium", "coins", "payouts"];
const DAY = 24 * 60 * 60 * 1000;

export default function AdminPanel() {
  const [tab, setTab] = useState<Tab>("stats");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold neon-text">Admin dashboard</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((x) => (
          <button key={x} onClick={() => setTab(x)} className={`px-3 py-1.5 rounded-xl text-sm capitalize whitespace-nowrap ${tab === x ? "bg-purple-500/40 text-cyan-200" : "text-slate-400 border border-slate-700"}`}>
            {x}
          </button>
        ))}
      </div>
      {tab === "stats" && <Stats />}
      {tab === "users" && <Users />}
      {tab === "posts" && <Posts />}
      {tab === "reports" && <Reports />}
      {tab === "ads" && <Ads />}
      {tab === "premium" && <PremiumRequests />}
      {tab === "coins" && <CoinRequests />}
      {tab === "payouts" && <Payouts />}
    </div>
  );
}

function Stats() {
  const [s, setS] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const sb = createClient();
    const head = { count: "exact" as const, head: true };
    Promise.all([
      sb.from("profiles").select("*", head),
      sb.from("posts").select("*", head),
      sb.from("comments").select("*", head),
      sb.from("stories").select("*", head).gt("expires_at", new Date().toISOString()),
      sb.from("messages").select("*", head),
      sb.from("profiles").select("*", head).eq("is_premium", true),
      sb.from("reports").select("*", head).eq("status", "open"),
      sb.from("premium_requests").select("*", head).eq("status", "pending"),
    ]).then((r) =>
      setS({
        Users: r[0].count ?? 0,
        Posts: r[1].count ?? 0,
        Comments: r[2].count ?? 0,
        "Active stories": r[3].count ?? 0,
        Messages: r[4].count ?? 0,
        "Premium users": r[5].count ?? 0,
        "Open reports": r[6].count ?? 0,
        "Pending premium": r[7].count ?? 0,
      })
    );
  }, []);
  if (!s) return <Spinner />;
  return (
    <div className="grid grid-cols-2 gap-3">
      {Object.entries(s).map(([k, v]) => (
        <div key={k} className="card3d p-4">
          <p className="text-2xl font-bold neon-text">{v}</p>
          <p className="text-xs text-slate-400">{k}</p>
        </div>
      ))}
    </div>
  );
}

type U = { id: string; username: string; full_name: string | null; avatar_url: string | null; is_premium: boolean; is_banned: boolean; role: "user" | "admin"; premium_until: string | null };

function Users() {
  const me = useMe();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<U[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const term = q.trim().replace(/[%,()\\]/g, " ").trim();
    let query = createClient()
      .from("profiles")
      .select("id, username, full_name, avatar_url, is_premium, is_banned, role, premium_until")
      .order("created_at", { ascending: false })
      .limit(50);
    if (term) query = query.or(`username.ilike.%${term}%,full_name.ilike.%${term}%`);
    const { data, error } = await query;
    if (error) setErr(error.message);
    setRows((data ?? []) as U[]);
  }, [q]);

  useEffect(() => {
    const id = setTimeout(load, 300);
    return () => clearTimeout(id);
  }, [load]);

  async function patch(id: string, values: Partial<Pick<U, "is_banned" | "is_premium" | "premium_until" | "role">>) {
    const { error } = await createClient().from("profiles").update(values).eq("id", id);
    if (error) setErr(error.message);
    else load();
  }

  return (
    <div className="space-y-3">
      <input className="input-neon" placeholder="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="text-red-400 text-sm">{err}</p>}
      {rows === null ? <Spinner /> : rows.map((u) => (
        <div key={u.id} className="card3d p-3 space-y-2">
          <div className="flex items-center gap-3">
            <Avatar url={u.avatar_url} name={u.full_name ?? u.username} size={36} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{u.full_name ?? u.username} <span className="text-xs text-slate-400">@{u.username}</span></p>
              <p className="text-xs text-slate-400">
                {u.role === "admin" && "admin · "}{u.is_premium ? `premium until ${u.premium_until ? new Date(u.premium_until).toLocaleDateString() : "forever"}` : "free"}{u.is_banned && " · BANNED"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button className="btn-ghost" onClick={() => patch(u.id, { is_banned: !u.is_banned })} disabled={u.id === me.id}>{u.is_banned ? "Unban" : "Ban"}</button>
            {u.is_premium ? (
              <button className="btn-ghost" onClick={() => patch(u.id, { is_premium: false, premium_until: null })}>Remove premium</button>
            ) : (
              <button className="btn-ghost" onClick={() => patch(u.id, { is_premium: true, premium_until: new Date(Date.now() + 30 * DAY).toISOString() })}>Premium +30 days</button>
            )}
            <button className="btn-ghost" onClick={() => patch(u.id, { role: u.role === "admin" ? "user" : "admin" })} disabled={u.id === me.id}>{u.role === "admin" ? "Remove admin" : "Make admin"}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

type P = { id: string; content: string | null; media_url: string | null; media_type: string | null; created_at: string; profiles: { username: string } };

function Posts() {
  const [rows, setRows] = useState<P[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("posts")
      .select("id, content, media_url, media_type, created_at, profiles(username)")
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) setErr(error.message);
    setRows((data ?? []) as unknown as P[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function del(id: string) {
    if (!window.confirm("Delete this post?")) return;
    const { error } = await createClient().from("posts").delete().eq("id", id);
    if (error) setErr(error.message);
    else load();
  }

  if (rows === null) return <Spinner />;
  return (
    <div className="space-y-3">
      {err && <ErrorBox text={err} />}
      {rows.map((p) => (
        <div key={p.id} className="card3d p-3 flex gap-3 items-start">
          <div className="flex-1 min-w-0 text-sm">
            <p className="text-xs text-slate-400">@{p.profiles.username} · {new Date(p.created_at).toLocaleString()}</p>
            <p className="break-words">{p.content ?? `[${p.media_type}]`}</p>
          </div>
          <button className="btn-ghost text-xs" onClick={() => del(p.id)}>Delete</button>
        </div>
      ))}
    </div>
  );
}

type R = { id: string; reason: string; reported_user_id: string | null; post_id: string | null; created_at: string; posts: { content: string | null; media_type: string | null } | null };

function Reports() {
  const [rows, setRows] = useState<R[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("reports")
      .select("id, reason, reported_user_id, post_id, created_at, posts(content, media_type)")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) setErr(error.message);
    setRows((data ?? []) as unknown as R[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id: string, status: "resolved" | "dismissed") {
    const { error } = await createClient().from("reports").update({ status }).eq("id", id);
    if (error) setErr(error.message);
    else load();
  }
  async function delPost(r: R) {
    if (!r.post_id || !window.confirm("Delete the reported post?")) return;
    const { error } = await createClient().from("posts").delete().eq("id", r.post_id);
    if (error) setErr(error.message);
    else load();
  }
  async function ban(r: R) {
    if (!r.reported_user_id || !window.confirm("Ban the reported user?")) return;
    const sb = createClient();
    const { error } = await sb.from("profiles").update({ is_banned: true }).eq("id", r.reported_user_id);
    if (error) return setErr(error.message);
    await sb.from("reports").update({ status: "resolved" }).eq("id", r.id);
    load();
  }

  if (rows === null) return <Spinner />;
  if (rows.length === 0) return <p className="text-center text-slate-400 py-8">No open reports.</p>;
  return (
    <div className="space-y-3">
      {err && <ErrorBox text={err} />}
      {rows.map((r) => (
        <div key={r.id} className="card3d p-3 space-y-2 text-sm">
          <p><b>Reason:</b> {r.reason}</p>
          {r.posts && <p className="text-slate-300 break-words border-s-2 border-purple-500/40 ps-2">{r.posts.content ?? `[${r.posts.media_type}]`}</p>}
          <div className="flex flex-wrap gap-2 text-xs">
            {r.post_id && <button className="btn-ghost" onClick={() => delPost(r)}>Delete post</button>}
            {r.reported_user_id && <button className="btn-ghost" onClick={() => ban(r)}>Ban user</button>}
            <button className="btn-ghost" onClick={() => setStatus(r.id, "resolved")}>Resolve</button>
            <button className="btn-ghost" onClick={() => setStatus(r.id, "dismissed")}>Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Ads() {
  const me = useMe();
  const [rows, setRows] = useState<Ad[] | null>(null);
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("ads").select("*").order("created_at", { ascending: false });
    if (error) setErr(error.message);
    setRows((data ?? []) as Ad[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || clean.length > 120) return setErr("Title is required (max 120 characters).");
    if (link.trim() && !safeUrl(link.trim())) return setErr("Link must start with http:// or https://");
    setBusy(true);
    setErr("");
    try {
      const img = file ? await uploadMedia("posts", file, me.id, true) : null;
      const { error } = await createClient().from("ads").insert({
        title: clean,
        link_url: link.trim() || null,
        image_url: img && img.type === "image" ? img.url : null,
        placement: "feed",
      });
      if (error) throw error;
      setTitle("");
      setLink("");
      setFile(null);
      load();
    } catch (e2) {
      setErr(errMsg(e2, "Error"));
    } finally {
      setBusy(false);
    }
  }
  async function toggle(a: Ad) {
    await createClient().from("ads").update({ active: !a.active }).eq("id", a.id);
    load();
  }
  async function del(a: Ad) {
    if (!window.confirm("Delete this ad?")) return;
    await createClient().from("ads").delete().eq("id", a.id);
    load();
  }

  return (
    <div className="space-y-3">
      <form onSubmit={create} className="card3d p-4 space-y-3">
        <input className="input-neon" placeholder="Ad title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="input-neon" placeholder="Link (https://...)" value={link} onChange={(e) => setLink(e.target.value)} />
        <input type="file" accept="image/*" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {err && <p className="text-red-400 text-sm">{err}</p>}
        <button className="btn-neon w-full" disabled={busy}>{busy ? "Saving..." : "Create ad (feed)"}</button>
      </form>
      {rows === null ? <Spinner /> : rows.map((a) => (
        <div key={a.id} className="card3d p-3 flex items-center gap-3 text-sm">
          <span className="flex-1 min-w-0 truncate">{a.title} <span className={a.active ? "text-green-400" : "text-slate-500"}>({a.active ? "active" : "off"})</span></span>
          <button className="btn-ghost text-xs" onClick={() => toggle(a)}>{a.active ? "Turn off" : "Turn on"}</button>
          <button className="btn-ghost text-xs" onClick={() => del(a)}>Delete</button>
        </div>
      ))}
    </div>
  );
}

type PR = { id: string; user_id: string; plan: "monthly" | "yearly"; reference: string; created_at: string; profiles: { username: string; full_name: string | null } };

function PremiumRequests() {
  const [rows, setRows] = useState<PR[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("premium_requests")
      .select("id, user_id, plan, reference, created_at, profiles(username, full_name)")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) setErr(error.message);
    setRows((data ?? []) as unknown as PR[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(r: PR, approve: boolean) {
    const sb = createClient();
    setErr("");
    if (approve) {
      const { data: p } = await sb.from("profiles").select("premium_until").eq("id", r.user_id).single();
      const base = p?.premium_until && new Date(p.premium_until) > new Date() ? new Date(p.premium_until).getTime() : Date.now();
      const until = new Date(base + (r.plan === "yearly" ? 365 : 30) * DAY).toISOString();
      const { error } = await sb.from("profiles").update({ is_premium: true, premium_until: until }).eq("id", r.user_id);
      if (error) return setErr(error.message);
    }
    const { error } = await sb.from("premium_requests").update({ status: approve ? "approved" : "rejected" }).eq("id", r.id);
    if (error) return setErr(error.message);
    load();
  }

  if (rows === null) return <Spinner />;
  if (rows.length === 0) return <p className="text-center text-slate-400 py-8">No pending requests.</p>;
  return (
    <div className="space-y-3">
      {err && <ErrorBox text={err} />}
      {rows.map((r) => (
        <div key={r.id} className="card3d p-3 space-y-2 text-sm">
          <p><b>@{r.profiles.username}</b> · {r.plan}</p>
          <p className="text-slate-300 break-words">Ref: {r.reference}</p>
          <div className="flex gap-2 text-xs">
            <button className="btn-ghost" onClick={() => decide(r, true)}>Approve</button>
            <button className="btn-ghost" onClick={() => decide(r, false)}>Reject</button>
          </div>
        </div>
      ))}
    </div>
  );
}

type CR = { id: string; coins: number; reference: string; created_at: string; profiles: { username: string } };

function CoinRequests() {
  const [rows, setRows] = useState<CR[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("coin_requests")
      .select("id, coins, reference, created_at, profiles(username)")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) setErr(error.message);
    setRows((data ?? []) as unknown as CR[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, approve: boolean) {
    const { error } = await createClient().rpc("admin_decide_coin_request", { p_id: id, p_approve: approve });
    if (error) setErr(error.message);
    else load();
  }

  if (rows === null) return <Spinner />;
  if (rows.length === 0) return <p className="text-center text-slate-400 py-8">No pending coin requests.</p>;
  return (
    <div className="space-y-3">
      {err && <ErrorBox text={err} />}
      {rows.map((r) => (
        <div key={r.id} className="card3d p-3 space-y-2 text-sm">
          <p><b>@{r.profiles.username}</b> wants <b>{r.coins}</b> coins (should pay <b>{fmtPkr(r.coins)}</b>)</p>
          <p className="text-slate-300 break-words">Payment ref: {r.reference}</p>
          <div className="flex gap-2 text-xs">
            <button className="btn-ghost" onClick={() => decide(r.id, true)}>Approve (add coins)</button>
            <button className="btn-ghost" onClick={() => decide(r.id, false)}>Reject</button>
          </div>
        </div>
      ))}
    </div>
  );
}

type WD = { id: string; coins: number; method: string; account: string; created_at: string; profiles: { username: string } };

function Payouts() {
  const [rows, setRows] = useState<WD[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("withdrawal_requests")
      .select("id, coins, method, account, created_at, profiles(username)")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) setErr(error.message);
    setRows((data ?? []) as unknown as WD[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, paid: boolean) {
    if (paid && !window.confirm("Did you send the money to this account?")) return;
    const { error } = await createClient().rpc("admin_decide_withdrawal", { p_id: id, p_paid: paid });
    if (error) setErr(error.message);
    else load();
  }

  if (rows === null) return <Spinner />;
  if (rows.length === 0) return <p className="text-center text-slate-400 py-8">No pending payouts.</p>;
  return (
    <div className="space-y-3">
      {err && <ErrorBox text={err} />}
      {rows.map((r) => (
        <div key={r.id} className="card3d p-3 space-y-2 text-sm">
          <p><b>@{r.profiles.username}</b> · {r.coins} coins = <b>{fmtPkr(r.coins)}</b> · {r.method}</p>
          <p className="text-slate-300 break-words">Account: {r.account}</p>
          <div className="flex gap-2 text-xs">
            <button className="btn-ghost" onClick={() => decide(r.id, true)}>Mark paid</button>
            <button className="btn-ghost" onClick={() => decide(r.id, false)}>Reject (refund)</button>
          </div>
        </div>
      ))}
    </div>
  );
}
