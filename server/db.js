// SQLite database (built into Node 22.13+). File: data/site.db
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { DATA } = require('./config');

fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'site.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, cat TEXT NOT NULL, name TEXT NOT NULL, desc TEXT NOT NULL DEFAULT '',
  size_min REAL NOT NULL DEFAULT 0, size_max REAL NOT NULL DEFAULT 0,
  cls TEXT NOT NULL DEFAULT '[]', mat TEXT NOT NULL DEFAULT '[]', op TEXT NOT NULL DEFAULT '[]',
  ind TEXT NOT NULL DEFAULT '[]', svc TEXT NOT NULL DEFAULT '[]',
  ends TEXT NOT NULL DEFAULT '', design TEXT NOT NULL DEFAULT '', test TEXT NOT NULL DEFAULT '',
  overview TEXT NOT NULL DEFAULT '[]', features TEXT NOT NULL DEFAULT '[]', images TEXT NOT NULL DEFAULT '[]',
  sort INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Guide',
  excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', cover TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, published_at TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS countries (
  slug TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL, industries TEXT NOT NULL DEFAULT '[]',
  cities TEXT NOT NULL DEFAULT '', ports TEXT NOT NULL DEFAULT '', standards TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT, email TEXT, phone TEXT, company TEXT, country TEXT, product TEXT, message TEXT, page TEXT,
  ip_hash TEXT, status TEXT NOT NULL DEFAULT 'new', mailed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL,
  failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL, expires INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_enq_created ON enquiries(created_at);
`);

const J = s => { try { return JSON.parse(s || '[]'); } catch { return []; } };

function productRow(r) {
  if (!r) return null;
  return {
    id: r.id, cat: r.cat, name: r.name, desc: r.desc, size: [r.size_min, r.size_max],
    cls: J(r.cls), mat: J(r.mat), op: J(r.op), ind: J(r.ind), svc: J(r.svc),
    ends: r.ends, design: r.design, test: r.test, overview: J(r.overview), features: J(r.features),
    images: J(r.images), sort: r.sort, published: !!r.published, updated_at: r.updated_at
  };
}
function countryRow(r) {
  if (!r) return null;
  return { ...r, industries: J(r.industries), enabled: !!r.enabled };
}

const products = {
  all: (onlyPublished = true) => db.prepare(`SELECT * FROM products ${onlyPublished ? 'WHERE published = 1' : ''} ORDER BY sort, name`).all().map(productRow),
  get: id => productRow(db.prepare('SELECT * FROM products WHERE id = ?').get(id)),
  save(p, isNew) {
    const v = [p.cat, p.name, p.desc, p.size[0], p.size[1], JSON.stringify(p.cls), JSON.stringify(p.mat), JSON.stringify(p.op),
      JSON.stringify(p.ind), JSON.stringify(p.svc), p.ends, p.design, p.test, JSON.stringify(p.overview), JSON.stringify(p.features),
      JSON.stringify(p.images), p.sort, p.published ? 1 : 0];
    if (isNew) db.prepare(`INSERT INTO products (cat,name,desc,size_min,size_max,cls,mat,op,ind,svc,ends,design,test,overview,features,images,sort,published,id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...v, p.id);
    else db.prepare(`UPDATE products SET cat=?,name=?,desc=?,size_min=?,size_max=?,cls=?,mat=?,op=?,ind=?,svc=?,ends=?,design=?,test=?,overview=?,features=?,images=?,sort=?,published=?,updated_at=datetime('now') WHERE id=?`).run(...v, p.id);
  },
  remove: id => db.prepare('DELETE FROM products WHERE id = ?').run(id),
  count: () => db.prepare('SELECT COUNT(*) n FROM products').get().n,
};

const posts = {
  published: (limit = 100) => db.prepare(`SELECT * FROM posts WHERE published = 1 ORDER BY featured DESC, published_at DESC LIMIT ?`).all(limit),
  latest: (limit = 3) => db.prepare(`SELECT * FROM posts WHERE published = 1 ORDER BY published_at DESC LIMIT ?`).all(limit),
  all: () => db.prepare('SELECT * FROM posts ORDER BY COALESCE(published_at, updated_at) DESC').all(),
  bySlug: slug => db.prepare('SELECT * FROM posts WHERE slug = ?').get(slug),
  get: id => db.prepare('SELECT * FROM posts WHERE id = ?').get(id),
  save(p) {
    if (p.featured) db.prepare('UPDATE posts SET featured = 0 WHERE id != ?').run(p.id || -1);
    const v = [p.slug, p.title, p.category, p.excerpt, p.body, p.cover, p.featured ? 1 : 0, p.published ? 1 : 0, p.published_at];
    if (p.id) { db.prepare(`UPDATE posts SET slug=?,title=?,category=?,excerpt=?,body=?,cover=?,featured=?,published=?,published_at=?,updated_at=datetime('now') WHERE id=?`).run(...v, p.id); return p.id; }
    return Number(db.prepare(`INSERT INTO posts (slug,title,category,excerpt,body,cover,featured,published,published_at) VALUES (?,?,?,?,?,?,?,?,?)`).run(...v).lastInsertRowid);
  },
  remove: id => db.prepare('DELETE FROM posts WHERE id = ?').run(id),
  count: () => db.prepare('SELECT COUNT(*) n FROM posts').get().n,
};

const countries = {
  all: (onlyEnabled = true) => db.prepare(`SELECT * FROM countries ${onlyEnabled ? 'WHERE enabled = 1' : ''} ORDER BY region, name`).all().map(countryRow),
  get: slug => countryRow(db.prepare('SELECT * FROM countries WHERE slug = ?').get(slug)),
  save(c, isNew) {
    const v = [c.name, c.region, JSON.stringify(c.industries), c.cities, c.ports, c.standards, c.intro, c.enabled ? 1 : 0];
    if (isNew) db.prepare('INSERT INTO countries (name,region,industries,cities,ports,standards,intro,enabled,slug) VALUES (?,?,?,?,?,?,?,?,?)').run(...v, c.slug);
    else db.prepare(`UPDATE countries SET name=?,region=?,industries=?,cities=?,ports=?,standards=?,intro=?,enabled=?,updated_at=datetime('now') WHERE slug=?`).run(...v, c.slug);
  },
  remove: slug => db.prepare('DELETE FROM countries WHERE slug = ?').run(slug),
  count: () => db.prepare('SELECT COUNT(*) n FROM countries').get().n,
};

const settings = {
  get: (k, d = '') => db.prepare('SELECT value FROM settings WHERE key = ?').get(k)?.value ?? d,
  set: (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v)),
};

module.exports = { db, products, posts, countries, settings };
