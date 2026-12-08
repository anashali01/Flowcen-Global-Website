// Admin panel: products, blog, enquiries, export countries, settings.
const path = require('path');
const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const cfg = require('../config');
const { db, products, posts, countries, settings } = require('../db');
const sec = require('../security');
const T = require('../taxonomy');
const { esc, slugify, saveImage, deleteUpload, fmtDate } = require('../util');

const router = express.Router();
const A = cfg.adminPath;

router.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' });
  next();
});
router.use('/static', express.static(path.join(__dirname, 'static'), { maxAge: '1h' }));
router.use(express.urlencoded({ extended: false, limit: '1mb', parameterLimit: 300 }));

// Image uploads: max 10 files, 8 MB each, images only. Every file is re-encoded with sharp before saving.
const mpart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10, fields: 200, fieldSize: 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(null, /^image\/(jpeg|png|webp|gif|avif)$/.test(f.mimetype)),
}).fields([{ name: 'images', maxCount: 10 }, { name: 'cover', maxCount: 1 }]);
const upload = (req, res, next) => mpart(req, res, err => err ? res.status(400).send(page(req, 'Upload error', `<p class="err">${esc(err.message)}</p><p>Use the browser back button and try again (max 10 photos, 8 MB each).</p>`)) : next());

const csrf = (req, res, next) => sec.csrfOk(req) ? next() : res.status(403).send('Security token expired. Go back, refresh the page and try again.');
const guard = [upload, csrf];

// ---------- Layout ----------
const NAV = [['', 'Dashboard'], ['/products', 'Products'], ['/posts', 'Blog'], ['/enquiries', 'Enquiries'], ['/countries', 'Countries'], ['/settings', 'Settings']];
function page(req, title, body, { active = '' } = {}) {
  const s = req.session;
  const newEnq = s ? db.prepare("SELECT COUNT(*) n FROM enquiries WHERE status = 'new'").get().n : 0;
  const flash = req.query.ok ? `<div class="flash">${esc(String(req.query.ok).slice(0, 120))}</div>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Flowcen Admin</title>
<link rel="icon" href="/assets/img/logo.png"><link rel="stylesheet" href="${A}/static/admin.css?v=1"></head>
<body class="${s ? '' : 'auth'}">
${s ? `<aside class="side"><a class="brand" href="${A}"><img src="/assets/img/logo-light.png" alt="Flowcen Global"></a>
<nav>${NAV.map(([h, l]) => `<a href="${A}${h}" class="${active === h ? 'on' : ''}">${l}${h === '/enquiries' && newEnq ? `<i>${newEnq}</i>` : ''}</a>`).join('')}</nav>
<div class="side-foot"><a href="/" target="_blank">View website ↗</a>
<form method="post" action="${A}/logout"><input type="hidden" name="_csrf" value="${esc(s.csrf)}"><button>Log out (${esc(s.username)})</button></form></div></aside>` : ''}
<main class="main">${flash}${body}</main>
<script src="${A}/static/admin.js?v=1"></script></body></html>`;
}
const send = (res, h) => res.type('html').send(h);
const go = (res, to, msg) => res.redirect(303, A + to + (msg ? `?ok=${encodeURIComponent(msg)}` : ''));
const tok = req => `<input type="hidden" name="_csrf" value="${esc(req.session.csrf)}">`;
const checks = (name, opts, sel) => `<div class="checks">${Object.entries(opts).map(([k, v]) => `<label><input type="checkbox" name="${name}" value="${esc(k)}" ${sel.includes(k) ? 'checked' : ''}> ${esc(v)}</label>`).join('')}</div>`;
const arr = v => (v === undefined ? [] : Array.isArray(v) ? v : [v]).map(String);
const str = (v, max) => String(v ?? '').trim().slice(0, max);

// ---------- Auth ----------
const loginLimiter = rateLimit({ windowMs: 15 * 60e3, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (req, res) => res.status(429).send(page(req, 'Login', loginForm('Too many login attempts from your network. Wait 15 minutes.'))) });
const loginForm = (err = '') => `<div class="login"><img src="/assets/img/logo.png" alt="Flowcen Global"><h1>Admin login</h1>
${err ? `<p class="err">${esc(err)}</p>` : ''}
<form method="post" action="${A}/login" autocomplete="on"><label>Username<input name="username" required maxlength="60" autocomplete="username" autofocus></label>
<label>Password<input type="password" name="password" required maxlength="200" autocomplete="current-password"></label>
<button class="btn">Log in</button></form></div>`;

router.get('/login', (req, res) => {
  if (sec.getSession(req)) return res.redirect(303, A);
  const none = !db.prepare('SELECT 1 FROM admins LIMIT 1').get();
  send(res, page(req, 'Login', loginForm(none ? 'No admin account yet. Run "npm run create-admin" on the server first.' : '')));
});
router.post('/login', loginLimiter, (req, res) => {
  // Login form is protected by SameSite cookies + same-origin check (no session exists yet for a CSRF token)
  const origin = req.get('origin') || req.get('referer') || '';
  try { if (new URL(origin).host !== req.get('host')) throw 0; } catch { return res.status(403).send('Blocked'); }
  const r = sec.login(req.body.username, req.body.password);
  if (r.error) return res.status(401).send(page(req, 'Login', loginForm(r.error)));
  sec.createSession(res, r.admin.id);
  res.redirect(303, A);
});

// Everything below needs a logged-in admin
router.use((req, res, next) => {
  req.session = sec.getSession(req);
  if (!req.session) return req.method === 'GET' ? res.redirect(303, A + '/login') : res.status(401).send('Please log in again.');
  next();
});
router.post('/logout', guard, (req, res) => { sec.destroySession(req, res); res.redirect(303, A + '/login'); });

// ---------- Dashboard ----------
router.get('/', (req, res) => {
  const c = q => db.prepare(q).get().n;
  const latest = db.prepare('SELECT * FROM enquiries ORDER BY id DESC LIMIT 6').all();
  send(res, page(req, 'Dashboard', `<h1>Dashboard</h1>
<div class="stats">
  <a href="${A}/enquiries"><b>${c("SELECT COUNT(*) n FROM enquiries WHERE status='new'")}</b>New enquiries</a>
  <a href="${A}/products"><b>${c('SELECT COUNT(*) n FROM products')}</b>Products</a>
  <a href="${A}/posts"><b>${c('SELECT COUNT(*) n FROM posts WHERE published=1')}</b>Published posts</a>
  <a href="${A}/countries"><b>${c('SELECT COUNT(*) n FROM countries WHERE enabled=1')}</b>Country pages</a>
</div>
<div class="quick"><a class="btn" href="${A}/products/new">+ Add product</a><a class="btn" href="${A}/posts/new">+ Write blog post</a></div>
<h2>Latest enquiries</h2>${enqTable(latest)}
${!cfg.smtp.host ? `<p class="note">Email alerts are off. Add SMTP settings to the <code>.env</code> file to get every new enquiry by email. Enquiries are always saved here.</p>` : ''}`, { active: '' }));
});

// ---------- Products ----------
router.get('/products', (req, res) => {
  const list = products.all(false);
  send(res, page(req, 'Products', `<div class="head"><h1>Products <small>${list.length}</small></h1><a class="btn" href="${A}/products/new">+ Add product</a></div>
<input class="search" data-filter="#ptable tbody tr" placeholder="Search products…">
<table class="tbl" id="ptable"><thead><tr><th></th><th>Name</th><th>Category</th><th>Photos</th><th>Status</th><th></th></tr></thead><tbody>
${list.map(p => `<tr><td><img class="thumb" src="${esc(p.images[0] || '')}" alt=""></td><td><a href="${A}/products/${esc(p.id)}/edit"><b>${esc(p.name)}</b></a><br><small>${esc(p.id)}</small></td>
<td>${esc(T.CATS[p.cat] || p.cat)}</td><td>${p.images.length}</td><td>${p.published ? '<span class="tag ok">Live</span>' : '<span class="tag">Hidden</span>'}</td>
<td class="act"><a href="/product/${esc(p.id)}" target="_blank">View</a><a href="${A}/products/${esc(p.id)}/edit">Edit</a>
<form method="post" action="${A}/products/${esc(p.id)}/delete" data-confirm="Delete “${esc(p.name)}”? This cannot be undone.">${tok(req)}<button class="link danger">Delete</button></form></td></tr>`).join('')}
</tbody></table>`, { active: '/products' }));
});

function productForm(req, p, isNew, err = '') {
  const v = p || { id: '', cat: 'ball', name: '', desc: '', size: [0.5, 12], cls: [], mat: [], op: [], ind: [], svc: [], ends: '', design: '', test: 'API 598', overview: [], features: [], images: [], sort: 0, published: true };
  const action = isNew ? `${A}/products` : `${A}/products/${esc(v.id)}`;
  return page(req, isNew ? 'Add product' : 'Edit product', `<div class="head"><h1>${isNew ? 'Add product' : 'Edit: ' + esc(v.name)}</h1>${!isNew ? `<a class="btn ghost" href="/product/${esc(v.id)}" target="_blank">View on site ↗</a>` : ''}</div>
${err ? `<p class="err">${esc(err)}</p>` : ''}
<form method="post" action="${action}" enctype="multipart/form-data" class="form">${tok(req)}
<div class="card"><h3>Basic details</h3>
<div class="row"><label>Product name *<input name="name" value="${esc(v.name)}" required maxlength="120" data-slug-src></label>
<label>URL id ${isNew ? '(auto)' : '(fixed)'}<input name="id" value="${esc(v.id)}" maxlength="80" pattern="[a-z0-9-]+" ${isNew ? 'data-slug-dst' : 'readonly'}></label></div>
<div class="row"><label>Category *<select name="cat">${Object.entries(T.CATS).map(([k, l]) => `<option value="${k}" ${v.cat === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
<label>Sort order <small>(lower shows first)</small><input type="number" name="sort" value="${esc(v.sort)}" min="0" max="100000"></label></div>
<label>Short description * <small>(shown on cards, 1–2 lines)</small><textarea name="desc" rows="2" maxlength="400" required>${esc(v.desc)}</textarea></label>
<label class="inline"><input type="checkbox" name="published" value="1" ${v.published ? 'checked' : ''}> Show on website</label></div>

<div class="card"><h3>Photos</h3><p class="hint">First photo is the main image. Upload JPG / PNG / WEBP, max 8 MB each. Photos are converted to WEBP and resized automatically.</p>
<div class="imgs">${v.images.map((src, i) => `<div class="img"><img src="${esc(src)}" alt=""><input type="hidden" name="keep" value="${esc(src)}">
<label><input type="radio" name="main" value="${esc(src)}" ${i === 0 ? 'checked' : ''}> Main</label><label class="danger"><input type="checkbox" name="remove" value="${esc(src)}"> Remove</label></div>`).join('')}</div>
<label>Add photos<input type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple data-preview></label><div class="preview"></div></div>

<div class="card"><h3>Specifications</h3>
<div class="row"><label>Min size (inch) <small>e.g. 0.5 = 1/2"</small><input type="number" step="0.125" min="0" max="120" name="size_min" value="${esc(v.size[0])}"></label>
<label>Max size (inch) <small>0 = universal</small><input type="number" step="0.125" min="0" max="120" name="size_max" value="${esc(v.size[1])}"></label></div>
<label>End connections<input name="ends" value="${esc(v.ends)}" maxlength="200" placeholder="Flanged RF / RTJ, Butt Weld"></label>
<div class="row"><label>Design standard<input name="design" value="${esc(v.design)}" maxlength="200" placeholder="API 6D / ASME B16.34"></label>
<label>Testing<input name="test" value="${esc(v.test)}" maxlength="200" placeholder="API 598"></label></div>
<h4>Pressure class</h4>${checks('cls', Object.fromEntries(T.CLASSES.map(c => [c, c === 'PN10–40' ? c : 'Class ' + c])), v.cls)}
<h4>Material</h4>${checks('mat', T.MATS, v.mat)}
<h4>Operation</h4>${checks('op', T.OPS, v.op)}
<h4>Industry</h4>${checks('ind', T.INDS, v.ind)}
<h4>Service</h4>${checks('svc', T.SVCS, v.svc)}</div>

<div class="card"><h3>Overview page</h3>
<label>Overview <small>(leave an empty line between paragraphs)</small><textarea name="overview" rows="8" maxlength="6000">${esc(v.overview.join('\n\n'))}</textarea></label>
<label>Key features <small>(one per line, up to 8)</small><textarea name="features" rows="5" maxlength="2000">${esc(v.features.join('\n'))}</textarea></label></div>
<div class="bar"><button class="btn">${isNew ? 'Create product' : 'Save changes'}</button><a href="${A}/products">Cancel</a></div>
</form>`, { active: '/products' });
}
router.get('/products/new', (req, res) => send(res, productForm(req, null, true)));
router.get('/products/:id/edit', (req, res) => {
  const p = products.get(req.params.id);
  if (!p) return go(res, '/products', 'Product not found');
  send(res, productForm(req, p, false));
});

async function saveProduct(req, res, isNew) {
  const b = req.body, old = isNew ? null : products.get(req.params.id);
  if (!isNew && !old) return go(res, '/products', 'Product not found');
  const pick = (vals, allowed) => arr(vals).filter(x => allowed.includes(x));
  const num = (x, d) => { const n = Number(x); return Number.isFinite(n) && n >= 0 && n <= 120 ? Math.round(n * 8) / 8 : d; };
  const p = {
    id: isNew ? (slugify(b.id) || slugify(b.name)) : old.id,
    cat: T.CATS[b.cat] ? b.cat : 'ball', name: str(b.name, 120), desc: str(b.desc, 400),
    size: [num(b.size_min, 0), num(b.size_max, 0)],
    cls: pick(b.cls, T.CLASSES), mat: pick(b.mat, Object.keys(T.MATS)), op: pick(b.op, Object.keys(T.OPS)),
    ind: pick(b.ind, Object.keys(T.INDS)), svc: pick(b.svc, Object.keys(T.SVCS)),
    ends: str(b.ends, 200), design: str(b.design, 200), test: str(b.test, 200),
    overview: str(b.overview, 6000).split(/\n\s*\n/).map(s => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean),
    features: str(b.features, 2000).split('\n').map(s => s.trim()).filter(Boolean).slice(0, 8),
    sort: Math.min(100000, Math.max(0, parseInt(b.sort, 10) || 0)), published: b.published === '1',
  };
  if (p.size[1] && p.size[1] < p.size[0]) p.size = [p.size[1], p.size[0]];
  const err = !p.name ? 'Product name is required.' : !p.desc ? 'Short description is required.' : !p.id ? 'URL id is required.'
    : isNew && products.get(p.id) ? `A product with id "${p.id}" already exists. Choose another name or id.` : '';
  // Photos: keep only paths that already belonged to this product (never trust paths sent by the browser)
  const current = old ? old.images : [];
  const remove = arr(b.remove);
  let images = arr(b.keep).filter(s => current.includes(s) && !remove.includes(s));
  if (err) return res.status(400).send(productForm(req, { ...p, images: current }, isNew, err));
  const added = [];
  try {
    for (const f of req.files?.images || []) added.push(await saveImage(f.buffer, 'products'));
  } catch { added.forEach(deleteUpload); return res.status(400).send(productForm(req, { ...p, images: current }, isNew, 'One of the photos could not be read. Please upload a valid JPG, PNG or WEBP image.')); }
  images.push(...added);
  if (b.main && images.includes(b.main)) images = [b.main, ...images.filter(s => s !== b.main)];
  p.images = images;
  products.save(p, isNew);
  current.filter(s => !images.includes(s)).forEach(deleteUpload);
  go(res, `/products/${p.id}/edit`, isNew ? 'Product created' : 'Saved');
}
router.post('/products', guard, (req, res) => saveProduct(req, res, true));
router.post('/products/:id', guard, (req, res) => saveProduct(req, res, false));
router.post('/products/:id/delete', guard, (req, res) => {
  const p = products.get(req.params.id);
  if (p) { products.remove(p.id); p.images.forEach(deleteUpload); }
  go(res, '/products', p ? `Deleted “${p.name}”` : '');
});

// ---------- Blog ----------
router.get('/posts', (req, res) => {
  const list = posts.all();
  send(res, page(req, 'Blog', `<div class="head"><h1>Blog posts <small>${list.length}</small></h1><a class="btn" href="${A}/posts/new">+ Write post</a></div>
<table class="tbl"><thead><tr><th></th><th>Title</th><th>Category</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>
${list.map(p => `<tr><td>${p.cover ? `<img class="thumb" src="${esc(p.cover)}" alt="">` : ''}</td><td><a href="${A}/posts/${p.id}/edit"><b>${esc(p.title)}</b></a>${p.featured ? ' <span class="tag">Featured</span>' : ''}</td>
<td>${esc(p.category)}</td><td>${esc(fmtDate(p.published_at))}</td><td>${p.published ? '<span class="tag ok">Published</span>' : '<span class="tag">Draft</span>'}</td>
<td class="act">${p.published ? `<a href="/blog/${esc(p.slug)}" target="_blank">View</a>` : ''}<a href="${A}/posts/${p.id}/edit">Edit</a>
<form method="post" action="${A}/posts/${p.id}/delete" data-confirm="Delete this post? This cannot be undone.">${tok(req)}<button class="link danger">Delete</button></form></td></tr>`).join('')}
</tbody></table>`, { active: '/posts' }));
});
function postForm(req, p, err = '') {
  const v = p || { id: 0, title: '', slug: '', category: 'Guide', excerpt: '', body: '', cover: '', featured: 0, published: 0, published_at: new Date().toISOString().slice(0, 10) };
  return page(req, v.id ? 'Edit post' : 'New post', `<div class="head"><h1>${v.id ? 'Edit post' : 'Write a new post'}</h1>${v.id && v.published ? `<a class="btn ghost" href="/blog/${esc(v.slug)}" target="_blank">View on site ↗</a>` : ''}</div>
${err ? `<p class="err">${esc(err)}</p>` : ''}
<form method="post" action="${A}/posts${v.id ? '/' + v.id : ''}" enctype="multipart/form-data" class="form">${tok(req)}
<div class="card"><label>Title *<input name="title" value="${esc(v.title)}" required maxlength="160" data-slug-src></label>
<div class="row"><label>URL slug<input name="slug" value="${esc(v.slug)}" maxlength="80" pattern="[a-z0-9-]*" ${v.id ? '' : 'data-slug-dst'}></label>
<label>Category<select name="category">${T.BLOG_CATS.map(c => `<option ${v.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
<label>Publish date<input type="date" name="published_at" value="${esc((v.published_at || '').slice(0, 10))}"></label></div>
<label>Summary * <small>(shown on the blog cards and in Google)</small><textarea name="excerpt" rows="2" maxlength="300" required>${esc(v.excerpt)}</textarea></label>
<label>Article <small>— Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>- list</code>, <code>[link](https://…)</code>, tables</small>
<textarea name="body" rows="20" maxlength="60000" class="mono">${esc(v.body)}</textarea></label></div>
<div class="card"><h3>Cover image</h3>${v.cover ? `<div class="imgs"><div class="img"><img src="${esc(v.cover)}" alt=""><label class="danger"><input type="checkbox" name="remove_cover" value="1"> Remove</label></div></div>` : ''}
<label>${v.cover ? 'Replace' : 'Upload'} cover<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" data-preview></label><div class="preview"></div></div>
<div class="card"><label class="inline"><input type="checkbox" name="published" value="1" ${v.published ? 'checked' : ''}> Published (visible on website)</label>
<label class="inline"><input type="checkbox" name="featured" value="1" ${v.featured ? 'checked' : ''}> Featured (big card at the top of the blog)</label></div>
<div class="bar"><button class="btn">Save post</button><a href="${A}/posts">Cancel</a></div></form>`, { active: '/posts' });
}
router.get('/posts/new', (req, res) => send(res, postForm(req, null)));
router.get('/posts/:id/edit', (req, res) => {
  const p = posts.get(Number(req.params.id));
  if (!p) return go(res, '/posts', 'Post not found');
  send(res, postForm(req, p));
});
async function savePost(req, res, id) {
  const b = req.body, old = id ? posts.get(id) : null;
  if (id && !old) return go(res, '/posts', 'Post not found');
  const p = {
    id: id || 0, title: str(b.title, 160), slug: slugify(b.slug) || slugify(b.title), category: T.BLOG_CATS.includes(b.category) ? b.category : 'Guide',
    excerpt: str(b.excerpt, 300), body: String(b.body || '').slice(0, 60000), cover: old?.cover || '',
    featured: b.featured === '1', published: b.published === '1',
    published_at: /^\d{4}-\d{2}-\d{2}$/.test(b.published_at || '') ? b.published_at : new Date().toISOString().slice(0, 10),
  };
  const clash = posts.bySlug(p.slug);
  const err = !p.title ? 'Title is required.' : !p.excerpt ? 'Summary is required.' : !p.slug ? 'URL slug is required.'
    : clash && clash.id !== p.id ? `Another post already uses the URL "${p.slug}".` : '';
  if (err) return res.status(400).send(postForm(req, { ...p, featured: +p.featured, published: +p.published }, err));
  const oldCover = p.cover;
  if (b.remove_cover === '1') p.cover = '';
  const f = req.files?.cover?.[0];
  if (f) {
    try { p.cover = await saveImage(f.buffer, 'blog'); }
    catch { return res.status(400).send(postForm(req, { ...p, featured: +p.featured, published: +p.published }, 'Cover image could not be read.')); }
  }
  const newId = posts.save(p);
  if (oldCover && oldCover !== p.cover) deleteUpload(oldCover);
  go(res, `/posts/${newId}/edit`, 'Post saved');
}
router.post('/posts', guard, (req, res) => savePost(req, res, 0));
router.post('/posts/:id', guard, (req, res) => savePost(req, res, Number(req.params.id)));
router.post('/posts/:id/delete', guard, (req, res) => {
  const p = posts.get(Number(req.params.id));
  if (p) { posts.remove(p.id); deleteUpload(p.cover); }
  go(res, '/posts', p ? 'Post deleted' : '');
});

// ---------- Enquiries ----------
const STATUSES = ['new', 'replied', 'closed', 'spam'];
function enqTable(list) {
  if (!list.length) return '<p class="empty">No enquiries yet.</p>';
  return `<table class="tbl"><thead><tr><th>#</th><th>Date</th><th>Name</th><th>Country</th><th>Product / message</th><th>Status</th></tr></thead><tbody>
${list.map(e => `<tr class="${e.status === 'new' ? 'unread' : ''}"><td>${e.id}</td><td>${esc(fmtDate(e.created_at))}</td>
<td><a href="${A}/enquiries/${e.id}"><b>${esc(e.name)}</b></a><br><small>${esc(e.email)}</small></td><td>${esc(e.country)}</td>
<td><a href="${A}/enquiries/${e.id}">${esc((e.product ? e.product + ' — ' : '') + e.message).slice(0, 110)}</a></td><td><span class="tag s-${esc(e.status)}">${esc(e.status)}</span></td></tr>`).join('')}</tbody></table>`;
}
router.get('/enquiries', (req, res) => {
  const st = STATUSES.includes(req.query.s) ? req.query.s : '';
  const list = db.prepare(`SELECT * FROM enquiries ${st ? 'WHERE status = ?' : ''} ORDER BY id DESC LIMIT 500`).all(...(st ? [st] : []));
  send(res, page(req, 'Enquiries', `<div class="head"><h1>Enquiries</h1><a class="btn ghost" href="${A}/enquiries.csv">Download CSV</a></div>
<div class="tabs"><a href="${A}/enquiries" class="${st ? '' : 'on'}">All</a>${STATUSES.map(s => `<a href="${A}/enquiries?s=${s}" class="${st === s ? 'on' : ''}">${s}</a>`).join('')}</div>
${enqTable(list)}`, { active: '/enquiries' }));
});
router.get('/enquiries.csv', (req, res) => {
  const rows = db.prepare('SELECT id, created_at, name, email, phone, company, country, product, message, page, status FROM enquiries ORDER BY id DESC').all();
  // Prefix cells that start with = + - @ so Excel does not run them as formulas
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const head = ['id', 'created_at', 'name', 'email', 'phone', 'company', 'country', 'product', 'message', 'page', 'status'];
  res.type('text/csv').attachment(`enquiries-${new Date().toISOString().slice(0, 10)}.csv`)
    .send('﻿' + [head.join(','), ...rows.map(r => head.map(h => cell(r[h])).join(','))].join('\r\n'));
});
router.get('/enquiries/:id', (req, res) => {
  const e = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(Number(req.params.id));
  if (!e) return go(res, '/enquiries', 'Not found');
  const wa = e.phone ? e.phone.replace(/[^\d]/g, '') : '';
  send(res, page(req, `Enquiry #${e.id}`, `<div class="head"><h1>Enquiry #${e.id}</h1><a class="btn ghost" href="${A}/enquiries">← All enquiries</a></div>
<div class="card"><dl class="dl">
<dt>Date</dt><dd>${esc(e.created_at)} UTC</dd><dt>Name</dt><dd>${esc(e.name)}</dd>
<dt>Email</dt><dd><a href="mailto:${esc(e.email)}?subject=${encodeURIComponent('Re: Your enquiry to Flowcen Global')}">${esc(e.email)}</a></dd>
${e.phone ? `<dt>Phone</dt><dd>${esc(e.phone)}${wa.length >= 8 ? ` · <a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</dd>` : ''}
${e.company ? `<dt>Company</dt><dd>${esc(e.company)}</dd>` : ''}${e.country ? `<dt>Country</dt><dd>${esc(e.country)}</dd>` : ''}
${e.product ? `<dt>Product</dt><dd>${esc(e.product)}</dd>` : ''}${e.page ? `<dt>Sent from</dt><dd>${esc(e.page)}</dd>` : ''}
<dt>Email alert</dt><dd>${e.mailed ? 'Sent' : 'Not sent'}</dd></dl>
<h3>Message</h3><div class="msg">${esc(e.message)}</div></div>
<div class="bar"><form method="post" action="${A}/enquiries/${e.id}/status" class="inline-form">${tok(req)}
<select name="status">${STATUSES.map(s => `<option ${e.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn">Update status</button></form>
<form method="post" action="${A}/enquiries/${e.id}/delete" data-confirm="Delete this enquiry permanently?">${tok(req)}<button class="btn danger">Delete</button></form></div>`, { active: '/enquiries' }));
});
router.post('/enquiries/:id/status', guard, (req, res) => {
  if (STATUSES.includes(req.body.status)) db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id));
  go(res, `/enquiries/${Number(req.params.id)}`, 'Status updated');
});
router.post('/enquiries/:id/delete', guard, (req, res) => {
  db.prepare('DELETE FROM enquiries WHERE id = ?').run(Number(req.params.id));
  go(res, '/enquiries', 'Enquiry deleted');
});

// ---------- Countries ----------
const IND_OPTS = { ...T.INDS };
router.get('/countries', (req, res) => {
  const list = countries.all(false);
  send(res, page(req, 'Countries', `<div class="head"><h1>Export country pages <small>${list.length}</small></h1><a class="btn" href="${A}/countries/new">+ Add country</a></div>
<p class="hint">Each country gets its own landing page at <code>/export/country-name</code>. The page text is written automatically from these details; you can also write your own intro.</p>
<input class="search" data-filter="#ctable tbody tr" placeholder="Search countries…">
<table class="tbl" id="ctable"><thead><tr><th>Country</th><th>Region</th><th>Industries</th><th>Status</th><th></th></tr></thead><tbody>
${list.map(c => `<tr><td><a href="${A}/countries/${esc(c.slug)}/edit"><b>${esc(c.name)}</b></a></td><td>${esc(c.region)}</td><td><small>${c.industries.map(k => esc(T.INDS[k] || k)).join(', ')}</small></td>
<td>${c.enabled ? '<span class="tag ok">Live</span>' : '<span class="tag">Hidden</span>'}</td>
<td class="act"><a href="/export/${esc(c.slug)}" target="_blank">View</a><a href="${A}/countries/${esc(c.slug)}/edit">Edit</a>
<form method="post" action="${A}/countries/${esc(c.slug)}/delete" data-confirm="Delete the ${esc(c.name)} page?">${tok(req)}<button class="link danger">Delete</button></form></td></tr>`).join('')}
</tbody></table>`, { active: '/countries' }));
});
function countryForm(req, c, isNew, err = '') {
  const v = c || { slug: '', name: '', region: '', industries: [], cities: '', ports: '', standards: '', intro: '', enabled: true };
  const regions = [...new Set(countries.all(false).map(x => x.region))];
  return page(req, isNew ? 'Add country' : 'Edit country', `<div class="head"><h1>${isNew ? 'Add country' : esc(v.name)}</h1>${!isNew ? `<a class="btn ghost" href="/export/${esc(v.slug)}" target="_blank">View page ↗</a>` : ''}</div>
${err ? `<p class="err">${esc(err)}</p>` : ''}
<form method="post" action="${A}/countries${isNew ? '' : '/' + esc(v.slug)}" class="form">${tok(req)}<div class="card">
<div class="row"><label>Country name *<input name="name" value="${esc(v.name)}" required maxlength="80" data-slug-src></label>
<label>URL ${isNew ? '(auto)' : '(fixed)'}<input name="slug" value="${esc(v.slug)}" maxlength="80" pattern="[a-z0-9-]*" ${isNew ? 'data-slug-dst' : 'readonly'}></label>
<label>Region *<input name="region" value="${esc(v.region)}" list="regions" required maxlength="40"><datalist id="regions">${regions.map(r => `<option value="${esc(r)}">`).join('')}</datalist></label></div>
<h4>Industries to highlight</h4>${checks('industries', IND_OPTS, v.industries)}
<label>Main cities <small>(comma separated)</small><input name="cities" value="${esc(v.cities)}" maxlength="300"></label>
<label>Main ports <small>(comma separated)</small><input name="ports" value="${esc(v.ports)}" maxlength="300"></label>
<label>Local standards / notes<input name="standards" value="${esc(v.standards)}" maxlength="300"></label>
<label>Custom intro <small>(optional — leave empty to use the automatic text)</small><textarea name="intro" rows="4" maxlength="1200">${esc(v.intro)}</textarea></label>
<label class="inline"><input type="checkbox" name="enabled" value="1" ${v.enabled ? 'checked' : ''}> Page is live</label></div>
<div class="bar"><button class="btn">${isNew ? 'Create page' : 'Save'}</button><a href="${A}/countries">Cancel</a></div></form>`, { active: '/countries' });
}
router.get('/countries/new', (req, res) => send(res, countryForm(req, null, true)));
router.get('/countries/:slug/edit', (req, res) => {
  const c = countries.get(req.params.slug);
  if (!c) return go(res, '/countries', 'Not found');
  send(res, countryForm(req, c, false));
});
function saveCountry(req, res, isNew) {
  const b = req.body, old = isNew ? null : countries.get(req.params.slug);
  if (!isNew && !old) return go(res, '/countries', 'Not found');
  const c = {
    slug: isNew ? (slugify(b.slug) || slugify(b.name)) : old.slug, name: str(b.name, 80), region: str(b.region, 40),
    industries: arr(b.industries).filter(k => IND_OPTS[k]), cities: str(b.cities, 300), ports: str(b.ports, 300),
    standards: str(b.standards, 300), intro: str(b.intro, 1200), enabled: b.enabled === '1',
  };
  const err = !c.name || !c.region ? 'Name and region are required.' : !c.slug ? 'URL is required.' : isNew && countries.get(c.slug) ? 'This country already exists.' : '';
  if (err) return res.status(400).send(countryForm(req, c, isNew, err));
  countries.save(c, isNew);
  go(res, `/countries/${c.slug}/edit`, 'Saved');
}
router.post('/countries', guard, (req, res) => saveCountry(req, res, true));
router.post('/countries/:slug', guard, (req, res) => saveCountry(req, res, false));
router.post('/countries/:slug/delete', guard, (req, res) => { countries.remove(req.params.slug); go(res, '/countries', 'Country deleted'); });

// ---------- Settings ----------
router.get('/settings', (req, res) => send(res, page(req, 'Settings', `<h1>Settings</h1>
<form method="post" action="${A}/settings/notify" class="form"><div class="card"><h3>Enquiry email alerts</h3>
<p class="hint">New enquiries are emailed to this address. Email sending needs the SMTP settings in the <code>.env</code> file on the server (status: <b>${cfg.smtp.host ? 'configured' : 'not configured'}</b>).</p>
${tok(req)}<label>Send alerts to<input type="email" name="email" value="${esc(settings.get('notify_email') || cfg.notifyEmail)}" maxlength="120"></label>
<div class="bar"><button class="btn">Save</button></div></div></form>
<form method="post" action="${A}/settings/password" class="form"><div class="card"><h3>Change password</h3>${tok(req)}
<label>Current password<input type="password" name="current" required autocomplete="current-password"></label>
<div class="row"><label>New password <small>(min 10 characters, letters + numbers)</small><input type="password" name="next" required minlength="10" autocomplete="new-password"></label>
<label>Repeat new password<input type="password" name="again" required minlength="10" autocomplete="new-password"></label></div>
<div class="bar"><button class="btn">Change password</button></div></div></form>`, { active: '/settings' })));
router.post('/settings/notify', guard, (req, res) => {
  const e = str(req.body.email, 120);
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return go(res, '/settings', 'Invalid email address');
  settings.set('notify_email', e);
  go(res, '/settings', 'Saved');
});
router.post('/settings/password', guard, (req, res) => {
  const a = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.session.admin_id);
  const { current, next, again } = req.body;
  if (!sec.verifyPassword(current, a.pass_hash)) return go(res, '/settings', 'Current password is wrong');
  if (next !== again) return go(res, '/settings', 'New passwords do not match');
  const prob = sec.passwordProblem(next);
  if (prob) return go(res, '/settings', prob);
  db.prepare('UPDATE admins SET pass_hash = ? WHERE id = ?').run(sec.hashPassword(next), a.id);
  sec.destroyAllSessions(a.id); // log out everywhere
  sec.createSession(res, a.id);
  go(res, '/settings', 'Password changed. Other devices were logged out.');
});

module.exports = router;
