import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "./env";

// Tiny data layer. Production uses Supabase; DEMO mode uses a local JSON file.
type Row = Record<string, any>;
type Filter = Record<string, any>;
type Query = { eq?: Filter; order?: { col: string; asc?: boolean }; limit?: number; inArr?: [string, any[]] };

export interface Db {
  list(table: string, q?: Query): Promise<Row[]>;
  get(table: string, eq: Filter): Promise<Row | null>;
  insert(table: string, row: Row | Row[]): Promise<Row[]>;
  update(table: string, eq: Filter, patch: Row): Promise<Row[]>;
  remove(table: string, eq: Filter): Promise<void>;
  // Atomically claim a batch for processing; returns true if this caller got the lock.
  claimLock(batchId: string, seconds: number): Promise<boolean>;
}

let sb: SupabaseClient | null = null;
function supa() {
  if (!sb) {
    if (!env.supabaseUrl || !env.supabaseKey) throw new Error("Supabase is not configured. See SETUP.md.");
    sb = createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } });
  }
  return sb;
}

function check<T>(r: { data: T; error: any }): T {
  if (r.error) throw new Error(`Database error: ${r.error.message}`);
  return r.data;
}

const supabaseDb: Db = {
  async list(table, q = {}) {
    let s: any = supa().from(table).select("*");
    for (const [k, v] of Object.entries(q.eq || {})) s = v === null ? s.is(k, null) : s.eq(k, v);
    if (q.inArr) s = s.in(q.inArr[0], q.inArr[1]);
    if (q.order) s = s.order(q.order.col, { ascending: q.order.asc ?? true });
    if (q.limit) s = s.limit(q.limit);
    return check(await s) as Row[];
  },
  async get(table, eq) {
    const rows = await this.list(table, { eq, limit: 1 });
    return rows[0] || null;
  },
  async insert(table, row) {
    return check(await supa().from(table).insert(row).select("*")) as Row[];
  },
  async update(table, eq, patch) {
    let s: any = supa().from(table).update(patch);
    for (const [k, v] of Object.entries(eq)) s = s.eq(k, v);
    return check(await s.select("*")) as Row[];
  },
  async remove(table, eq) {
    let s: any = supa().from(table).delete();
    for (const [k, v] of Object.entries(eq)) s = s.eq(k, v);
    check(await s);
  },
  async claimLock(batchId, seconds) {
    const now = new Date();
    const until = new Date(now.getTime() + seconds * 1000).toISOString();
    const r = check(
      await supa()
        .from("batches")
        .update({ lock_until: until })
        .eq("id", batchId)
        .or(`lock_until.is.null,lock_until.lt.${now.toISOString()}`)
        .select("id"),
    ) as Row[];
    return r.length > 0;
  },
};

// ---------- DEMO: JSON file store ----------
const FILE = path.join(process.cwd(), ".demo-data.json");
let mem: Record<string, Row[]> | null = null;
let chain: Promise<any> = Promise.resolve();
async function load() {
  if (!mem) {
    try {
      mem = JSON.parse(await fs.readFile(FILE, "utf8"));
    } catch {
      mem = {};
    }
  }
  return mem!;
}
async function save() {
  await fs.writeFile(FILE, JSON.stringify(mem, null, 1));
}
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => {});
  return p;
}
const matches = (r: Row, eq: Filter = {}) => Object.entries(eq).every(([k, v]) => (v === null ? r[k] == null : r[k] === v));
const defaults: Record<string, () => Row> = {
  clients: () => ({ defaults: {}, archived: false }),
  copy_sets: () => ({ bodies: [], titles: [], descriptions: [] }),
  batches: () => ({ status: "draft", config: {}, assets: {}, went_live: false }),
  batch_items: () => ({ status: "pending" }),
  logs: () => ({ level: "info" }),
  rules: () => ({ enabled: true }),
};
let seq = 1;
const fileDb: Db = {
  list: (table, q = {}) =>
    serial(async () => {
      const d = await load();
      let rows = (d[table] || []).filter((r) => matches(r, q.eq));
      if (q.inArr) rows = rows.filter((r) => q.inArr![1].includes(r[q.inArr![0]]));
      if (q.order) {
        const { col, asc = true } = q.order;
        rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (asc ? 1 : -1));
      }
      if (q.limit) rows = rows.slice(0, q.limit);
      return structuredClone(rows);
    }),
  async get(table, eq) {
    return (await this.list(table, { eq, limit: 1 }))[0] || null;
  },
  insert: (table, row) =>
    serial(async () => {
      const d = await load();
      const now = new Date().toISOString();
      const rows = (Array.isArray(row) ? row : [row]).map((r) => ({
        ...(defaults[table]?.() || {}),
        id: table === "logs" || table === "rule_runs" ? seq++ + Date.now() * 1000 : randomUUID(),
        created_at: now,
        updated_at: now,
        ...r,
      }));
      d[table] = [...(d[table] || []), ...rows];
      await save();
      return structuredClone(rows);
    }),
  update: (table, eq, patch) =>
    serial(async () => {
      const d = await load();
      const out: Row[] = [];
      d[table] = (d[table] || []).map((r) => {
        if (!matches(r, eq)) return r;
        const n = { ...r, ...patch };
        out.push(n);
        return n;
      });
      await save();
      return structuredClone(out);
    }),
  remove: (table, eq) =>
    serial(async () => {
      const d = await load();
      d[table] = (d[table] || []).filter((r) => !matches(r, eq));
      if (table === "batches") d.batch_items = (d.batch_items || []).filter((r) => !matches({ id: r.batch_id }, eq));
      await save();
    }),
  claimLock: (batchId, seconds) =>
    serial(async () => {
      const d = await load();
      const b = (d.batches || []).find((r) => r.id === batchId);
      if (!b) return false;
      const now = Date.now();
      if (b.lock_until && new Date(b.lock_until).getTime() > now) return false;
      b.lock_until = new Date(now + seconds * 1000).toISOString();
      await save();
      return true;
    }),
};

export const db: Db = env.demo ? fileDb : supabaseDb;
