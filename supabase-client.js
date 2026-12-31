// DEMO: finto Supabase. Nessun server e nessuna chiave: i dati stanno nel browser.
export const SUPABASE_URL = 'https://demo.invalid';
export const SUPABASE_ANON_KEY = 'demo';
import { PDF } from './demo-pdf.js';
import { seed } from './demo-seed.js';
const KEY = 'mate-demo-db-v2';
const ME = { id: 'demo-user', email: 'demo@example.com' };
const fresh = () => ({ profiles: [{ id: ME.id, email: ME.email, full_name: 'Utente Demo', role: 'admin' }], ...seed({ id: ME.id, full_name: 'Utente Demo' }) });
let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { db = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const T = (n) => (db[n] ||= []);
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const ok = (data, extra = {}) => ({ data, error: null, ...extra });
const fail = (message) => ({ data: null, error: { message, code: 'DEMO' } });
const FK = { products: 'product_id', profiles: 'user_id', machines: 'machine_id', shelves: 'shelf_id' };

function join(table, row, select = '') {
  const out = { ...row };
  for (const [, rel] of select.matchAll(/(\w+)(?:!\w+)?\(/g)) {
    const fk = FK[rel];
    out[rel] = fk && fk in row ? T(rel).find((r) => r.id === row[fk]) || null : T(rel).filter((r) => r[table.replace(/s$/, '') + '_id'] === row.id);
  }
  return out;
}
const like = (v, p) => new RegExp('^' + String(p).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*') + '$', 'i').test(v ?? '');
const test = (v, op, x) => ({
  eq: () => String(v) === String(x), neq: () => String(v) !== String(x), in: () => [].concat(x).includes(v),
  is: () => (v ?? null) === (x === 'null' ? null : x), ilike: () => like(v, x), like: () => like(v, x),
  gt: () => v > x, gte: () => v >= x, lt: () => v < x, lte: () => v <= x,
}[op]?.() ?? true);

function from(table) {
  const q = { filters: [], sort: [], op: 'select', select: '', from: 0, to: Infinity };
  const run = () => {
    let rows = T(table).filter((r) => q.filters.every((f) => f(r)));
    if (q.op === 'insert' || q.op === 'upsert') {
      rows = [].concat(q.body).map((b) => {
        const old = q.op === 'upsert' && T(table).find((r) => r.id === b.id);
        if (old) return Object.assign(old, b);
        const row = { id: uid(), created_at: now(), ...b };
        T(table).push(row);
        return row;
      });
    } else if (q.op === 'update') rows.forEach((r) => Object.assign(r, q.body));
    else if (q.op === 'delete') db[table] = T(table).filter((r) => !rows.includes(r));
    if (q.op !== 'select') save();
    for (const [col, asc] of [...q.sort].reverse()) rows.sort((a, b) => String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'it', { numeric: true }) * (asc ? 1 : -1));
    const count = rows.length;
    rows = rows.slice(q.from, q.to).map((r) => join(table, r, q.select));
    if (q.head) return ok(null, { count });
    if (q.one) return rows[0] || q.one === 'maybe' ? ok(rows[0] || null) : fail('Elemento non trovato');
    return ok(rows, { count });
  };
  const api = new Proxy({}, {
    get(_, name) {
      if (name === 'then') return (res, rej) => Promise.resolve().then(run).then(res, rej);
      return (a, b, c) => {
        if (name === 'select') { q.select = a || ''; q.head = b?.head; }
        else if (['insert', 'update', 'upsert', 'delete'].includes(name)) { q.op = name; q.body = a; }
        else if (name === 'order') q.sort.push([a, b?.ascending !== false]);
        else if (name === 'limit') q.to = q.from + a;
        else if (name === 'range') { q.from = a; q.to = b + 1; }
        else if (name === 'single') q.one = true;
        else if (name === 'maybeSingle') q.one = 'maybe';
        else if (name === 'not') q.filters.push((r) => !test(r[a], b, c));
        else if (name === 'match') q.filters.push((r) => Object.entries(a).every(([k, v]) => r[k] === v));
        else if (name === 'or') q.filters.push((r) => a.split(',').some((s) => { const [col, op, ...v] = s.split('.'); return test(r[col], op, v.join('.')); }));
        else if (name === 'filter') q.filters.push((r) => test(r[a], b, c));
        else q.filters.push((r) => test(r[a], name, b));
        return api;
      };
    },
  });
  return api;
}

const stock = (p) => {
  const locs = T('product_locations').filter((l) => l.product_id === p.id);
  p.quantita_disponibile = locs.reduce((n, l) => n + Number(l.quantita || 0), 0);
  p.locazione = locs.map((l) => l.locazione).filter(Boolean).join(', ') || null;
};
const RPC = {
  set_product_locations({ p_product_id, p_rows }) {
    db.product_locations = T('product_locations').filter((l) => l.product_id !== p_product_id)
      .concat((p_rows || []).map((r) => ({ ...r, id: r.id || uid(), product_id: p_product_id })));
    const p = T('products').find((x) => x.id === p_product_id);
    if (p) stock(p);
  },
  set_product_barcodes({ p_product_id, p_primary }) {
    const p = T('products').find((x) => x.id === p_product_id);
    if (p) p.codice_barre = p_primary;
  },
  get_product_by_barcode: ({ p_codice_barre }) => T('products').filter((p) => p.codice_barre === p_codice_barre).map((p) => join('products', p, 'product_locations(*) product_barcodes(*)')),
  process_transaction(a) {
    const p = T('products').find((x) => x.id === a.p_product_id);
    if (!p) return fail('Articolo non trovato');
    const locs = T('product_locations').filter((l) => l.product_id === p.id);
    let loc = locs.find((l) => l.id === a.p_location_id) || locs[0];
    const qty = Number(a.p_quantita), sign = a.p_tipo === 'prelievo' ? -1 : 1;
    if (!(qty > 0)) return fail('Quantità non valida');
    if (sign < 0 && (loc?.quantita || 0) < qty) return fail('Quantità non disponibile');
    if (!loc) T('product_locations').push((loc = { id: uid(), product_id: p.id, locazione: null, quantita: 0 }));
    loc.quantita = Number(loc.quantita || 0) + sign * qty;
    stock(p);
    const tx = { id: uid(), product_id: p.id, user_id: ME.id, tipo: a.p_tipo, quantita: qty, data_ora: now(), punto_utilizzo_specifico: a.p_punto_utilizzo, note: a.p_note, linea: a.p_linea, macchinario: a.p_macchinario, locazione: loc.locazione, teste: a.p_teste, punti_testa: a.p_punti_testa };
    T('transactions').push(tx);
    return [{ ...tx, nuova_quantita: p.quantita_disponibile, quantita_disponibile: p.quantita_disponibile }];
  },
};

const session = { user: ME, access_token: 'demo' };
const channel = () => { const c = { on: () => c, subscribe: () => c, unsubscribe() {}, send() {}, track() {} }; return c; };
export const supabase = {
  from,
  async rpc(name, args) {
    const r = RPC[name]?.(args);
    save();
    return r?.error ? r : ok(r ?? []);
  },
  auth: {
    getSession: async () => ok({ session }),
    getUser: async () => ok({ user: ME }),
    signInWithPassword: async () => ok({ session, user: ME }),
    signOut: async () => ok(null),
    updateUser: async () => ok({ user: ME }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  storage: { from: () => ({
    upload: async () => fail('Caricamento file non disponibile nella demo'), remove: async () => ok([]), list: async () => ok([]),
    download: async (p) => { return PDF[p] ? ok(await (await fetch(PDF[p])).blob()) : fail('File non disponibile nella demo'); },
    createSignedUrl: async (p) => (PDF[p] ? ok({ signedUrl: PDF[p] }) : fail('File non disponibile nella demo')),
    createSignedUrls: async () => ok([]), getPublicUrl: () => ({ data: { publicUrl: '' } }),
  }) },
  functions: { invoke: async () => fail('Non disponibile nella demo') },
  channel, removeChannel() {}, realtime: { setAuth() {} },
};
