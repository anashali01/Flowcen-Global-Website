// Public pages rendered from the database: product data, blog, export-country pages, sitemap.
const fs = require('fs');
const path = require('path');
const express = require('express');
const cfg = require('./config');
const { products, posts, countries } = require('./db');
const T = require('./taxonomy');
const { esc, md, readMins, fmtDate } = require('./util');

const router = express.Router();
const V = '5'; // asset version (cache busting)
const tpl = f => fs.readFileSync(path.join(cfg.PUBLIC, f), 'utf8');
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const html = (res, s, code = 200) => res.status(code).type('html').set('Cache-Control', 'no-cache').send(s);

function layout({ title, desc = '', page = '', body, canonical = '', jsonld = null, bodyAttrs = '', css = [] }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(cfg.siteUrl + canonical)}">` : ''}
<meta property="og:title" content="${esc(title)}"><meta property="og:type" content="website">${desc ? `<meta property="og:description" content="${esc(desc)}">` : ''}
<link rel="icon" href="/assets/img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css?v=${V}">
<link rel="stylesheet" href="/assets/pages.css?v=${V}">
${css.map(c => `<link rel="stylesheet" href="${c}?v=${V}">`).join('\n')}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body data-page="${esc(page)}" ${bodyAttrs}>
<div id="site-header"></div>
${body}
<div id="site-footer"></div>
<script src="/assets/main.js?v=${V}"></script>
</body>
</html>`;
}
const notFound = res => html(res, layout({ title: 'Page not found — Flowcen Global', body: `
<header class="page-hero"><div class="wrap"><div class="crumbs"><a href="/">Home</a> / 404</div>
<h1>Page not found</h1><p>The page you are looking for has moved or does not exist.</p>
<p style="margin-top:26px"><a class="btn btn-primary" href="/products">Browse products ${ARROW}</a></p></div></header>` }), 404);

// ---------- Product data for the catalogue and detail pages (same format the frontend already uses) ----------
router.get('/assets/products-data.js', (req, res) => {
  const list = products.all();
  const P = list.map(p => ({ id: p.id, cat: p.cat, name: p.name, desc: p.desc, size: p.size, cls: p.cls, mat: p.mat, op: p.op, ind: p.ind, svc: p.svc,
    ends: p.ends, design: p.design, test: p.test, img: p.images[0] || '/assets/img/logo.png' }));
  const G = Object.fromEntries(list.map(p => [p.id, p.images.slice(1)]));
  const O = Object.fromEntries(list.map(p => [p.id, { ov: p.overview.length ? p.overview : [p.desc], feat: p.features }]));
  const j = v => JSON.stringify(v).replace(/</g, '\\u003c');
  res.type('application/javascript').set('Cache-Control', 'no-cache').send(`// Generated from the admin panel database
const CATS = ${j(T.CATS)};
const MATS = ${j(T.MATS)};
const OPS = ${j(T.OPS)};
const INDS = ${j(T.INDS)};
const SVCS = ${j(T.SVCS)};
const CLASSES = ${j(T.CLASSES)};
${T.inch.toString()}
const fmtSize = s => s[1] ? \`\${inch(s[0])} – \${inch(s[1])}\` : 'Universal';
const PRODUCTS = ${j(P)};
const GALLERY = ${j(G)};
const OVERVIEW = ${j(O)};
`);
});

// ---------- Home: latest blog posts ----------
const postCard = (p, i = 0) => `<a href="/blog/${esc(p.slug)}" class="post rv${i % 3 ? ' rv-d' + (i % 3) : ''}" data-g="${esc(p.category)}">
  <div class="ph"><img src="${esc(p.cover || '/assets/img/hero.webp')}" alt="" loading="lazy"></div>
  <div class="body"><div class="m"><span class="cat-tag">${esc(p.category)}</span>· ${readMins(p.body)} min read</div>
  <h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><span class="more">Read more →</span></div></a>`;

router.get(['/', '/index.html'], (req, res) => {
  if (req.path === '/index.html') return res.redirect(301, '/');
  html(res, tpl('index.html').replace('<!--LATEST_POSTS-->', posts.latest(3).map(postCard).join('')));
});

// ---------- Product detail: /product/<id> ----------
router.get('/product.html', (req, res) => {
  const id = String(req.query.id || '');
  res.redirect(301, id ? `/product/${encodeURIComponent(id)}` : '/products');
});
router.get('/product/:id', (req, res) => {
  const p = products.get(req.params.id);
  if (!p || !p.published) return notFound(res);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc, category: T.CATS[p.cat],
    image: p.images.map(i => cfg.siteUrl + i), brand: { '@type': 'Brand', name: 'Flowcen Global' } };
  const page = tpl('product.html')
    .replace(/<title>.*?<\/title>/, `<title>${esc(p.name)} — Flowcen Global</title>
<meta name="description" content="${esc(p.desc)}"><link rel="canonical" href="${esc(cfg.siteUrl)}/product/${esc(p.id)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  html(res, page);
});

// ---------- Blog ----------
router.get('/blog.html', (req, res) => res.redirect(301, '/blog'));
router.get('/blog', (req, res) => {
  const all = posts.published();
  const feat = all.find(p => p.featured) || all[0];
  const rest = all.filter(p => p !== feat);
  const cats = [...new Set(rest.map(p => p.category))];
  html(res, layout({ title: 'Blog — Flowcen Global', page: 'blog', canonical: '/blog',
    desc: 'Valve selection guides, technical articles and company news from Flowcen Global.', body: `
<header class="page-hero"><div class="wrap">
  <div class="crumbs rv"><a href="/">Home</a> / Blog</div>
  <h1 class="rv rv-d1">Insights &amp; valve guides</h1>
  <p class="rv rv-d2">Technical articles, selection guides and company news from the Flowcen Global team.</p>
</div></header>
<section style="padding-top:60px"><div class="wrap">
${feat ? `<a href="/blog/${esc(feat.slug)}" class="featured-post rv">
  <div class="ph"><img src="${esc(feat.cover || '/assets/img/hero.webp')}" alt=""></div>
  <div class="body"><div class="post"><div class="m" style="border:0"><span class="cat-tag" style="color:var(--blue);font-weight:600">Featured</span>· ${fmtDate(feat.published_at)} · ${readMins(feat.body)} min read</div></div>
    <h2>${esc(feat.title)}</h2><p>${esc(feat.excerpt)}</p>
    <span class="btn btn-primary" style="align-self:start">Read article →</span></div></a>` : '<p>No articles yet.</p>'}
${cats.length > 1 ? `<div class="filters blog-filters" style="position:static;padding:0"><button class="on" data-f="all">All</button>${cats.map(c => `<button data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
<div class="blog-grid">${rest.map(postCard).join('')}</div>
</div></section>` }));
});
router.get('/blog/:slug', (req, res) => {
  const p = posts.bySlug(req.params.slug);
  if (!p || !p.published) return notFound(res);
  const more = posts.latest(4).filter(x => x.id !== p.id).slice(0, 3);
  const url = `${cfg.siteUrl}/blog/${p.slug}`;
  const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt, datePublished: p.published_at,
    dateModified: p.updated_at, image: p.cover ? cfg.siteUrl + p.cover : undefined, mainEntityOfPage: url,
    author: { '@type': 'Organization', name: 'Flowcen Global' }, publisher: { '@type': 'Organization', name: 'Flowcen Global', logo: { '@type': 'ImageObject', url: cfg.siteUrl + '/assets/img/logo.png' } } };
  html(res, layout({ title: `${p.title} — Flowcen Global`, desc: p.excerpt, page: 'blog', canonical: `/blog/${p.slug}`, jsonld: ld, body: `
<header class="page-hero art-hero"><div class="wrap art-wrap">
  <div class="crumbs rv"><a href="/">Home</a> / <a href="/blog">Blog</a> / <span>${esc(p.category)}</span></div>
  <h1 class="rv rv-d1">${esc(p.title)}</h1>
  <div class="art-meta rv rv-d2"><span class="cat-tag">${esc(p.category)}</span><span>${fmtDate(p.published_at)}</span><span>${readMins(p.body)} min read</span></div>
</div></header>
<section class="art-sec"><div class="wrap art-wrap">
  ${p.cover ? `<figure class="art-cover rv"><img src="${esc(p.cover)}" alt="${esc(p.title)}"></figure>` : ''}
  <article class="article">${md(p.body)}</article>
  <div class="art-share"><span>Share</span>
    <a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(p.title + ' ' + url)}">WhatsApp</a>
    <a target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">LinkedIn</a>
    <a href="mailto:?subject=${encodeURIComponent(p.title)}&body=${encodeURIComponent(url)}">Email</a></div>
</div></section>
${more.length ? `<section style="padding-top:0"><div class="wrap"><div class="sec-head"><div><span class="eyebrow">Keep reading</span><h2>More articles</h2></div><a href="/blog" class="btn btn-ghost">All articles →</a></div>
<div class="blog-grid">${more.map(postCard).join('')}</div></div></section>` : ''}` }));
});

// ---------- Export country pages ----------
const IND_COPY = {
  oil: ['Oil & Gas', 'API 6D trunnion ball valves, API 600 gate valves and check valves for upstream, refinery and pipeline projects.'],
  chem: ['Chemical & Petrochemical', 'Stainless, duplex and PTFE-lined valves for corrosive and acid service.'],
  power: ['Power & Steam', 'Pressure-seal gate, globe and check valves, strainers and steam traps for boiler and turbine lines.'],
  lng: ['LNG & Cryogenic', 'Extended-bonnet cryogenic valves tested to −196 °C (BS 6364) for LNG and industrial gases.'],
  water: ['Water & Desalination', 'Butterfly, resilient-seated gate and check valves plus strainers for water, wastewater and desalination plants.'],
  mining: ['Mining & Slurry', 'Knife gate and wear-resistant valves for abrasive slurry, tailings and pulp.'],
  marine: ['Marine & Shipbuilding', 'Bronze and stainless valves for ballast, firefighting, cooling-water and cargo lines.'],
};
const catImages = () => {
  const m = {};
  for (const p of products.all()) if (!m[p.cat] && p.images[0]) m[p.cat] = p.images[0];
  return m;
};
const regionSlug = r => r.toLowerCase().replace(/[^a-z]+/g, '-');

router.get(['/export', '/countries'], (req, res) => {
  if (req.path === '/countries') return res.redirect(301, '/export');
  const list = countries.all();
  const ORDER = ['Middle East', 'Africa', 'South Asia', 'Southeast Asia', 'East Asia', 'Europe & CIS', 'Americas', 'Oceania'];
  const rank = r => (ORDER.indexOf(r) + 1 || 99);
  const regions = [...new Set(list.map(c => c.region))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  html(res, layout({ title: 'Countries We Export Industrial Valves To — Flowcen Global', page: 'export', canonical: '/export',
    desc: `Flowcen Global exports industrial valves from India to ${list.length}+ countries across the Middle East, Africa, Asia, Europe, the Americas and Oceania.`, body: `
<header class="page-hero"><div class="wrap">
  <div class="crumbs rv"><a href="/">Home</a> / Export markets</div>
  <h1 class="rv rv-d1">Valves made in India, delivered worldwide</h1>
  <p class="rv rv-d2">We supply ball, gate, globe, check, butterfly and cryogenic valves to ${list.length}+ countries. Choose your country to see the products, standards and ports we serve there.</p>
  <div class="region-jump rv rv-d3">${regions.map(r => `<a href="#${regionSlug(r)}">${esc(r)}</a>`).join('')}</div>
</div></header>
<section style="padding-top:50px"><div class="wrap">
${regions.map(r => `<div class="region" id="${regionSlug(r)}"><h2 class="region-h">${esc(r)}</h2><div class="country-grid">
${list.filter(c => c.region === r).map(c => `<a class="country-card" href="/export/${esc(c.slug)}"><b>${esc(c.name)}</b>
<small>${c.industries.slice(0, 3).map(k => esc(IND_COPY[k]?.[0] || k)).join(' · ')}</small><span>View →</span></a>`).join('')}
</div></div>`).join('')}
</div></section>` }));
});

router.get('/export/:slug', (req, res) => {
  const c = countries.get(req.params.slug);
  if (!c || !c.enabled) return notFound(res);
  const all = products.all();
  const imgs = catImages();
  const N = c.name;
  const intro = c.intro || `Flowcen Global manufactures industrial valves in India and exports them to ${N}. We supply ${c.industries.slice(0, 3).map(k => (IND_COPY[k]?.[0] || k).toLowerCase()).join(', ')} projects with valves built to API, ASME, BS and EN standards — with full test certificates, third-party inspection and export packing.`;
  const cities = c.cities.split(',').map(s => s.trim()).filter(Boolean);
  const ports = c.ports.split(',').map(s => s.trim()).filter(Boolean);
  const same = countries.all().filter(x => x.region === c.region && x.slug !== c.slug).slice(0, 10);
  const faq = [
    [`Do you export industrial valves to ${N}?`, `Yes. We export to ${N} regularly${ports.length ? `, shipping by sea to ${ports.slice(0, 2).join(' and ')}` : ''}. We can quote FOB India, CIF or DAP to your site.`],
    [`Which standards do your valves meet for ${N}?`, `Our valves are designed to API 6D, API 600, API 602, API 608, API 609 and ASME B16.34, and tested to API 598. ${c.standards ? `For ${N} we commonly work to: ${c.standards}.` : ''}`],
    [`What documents come with an export order to ${N}?`, 'Commercial invoice, packing list, certificate of origin, EN 10204 3.1 material test certificates, pressure test reports and, when required, third-party inspection reports (TPI).'],
    [`How long does delivery to ${N} take?`, 'Standard valves are usually ready in 4–8 weeks after the order is confirmed, depending on size, material and quantity. Sea transit time is added on top. Ask us for the exact lead time with your quotation.'],
  ];
  const ld = [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'Flowcen Global', url: cfg.siteUrl, logo: cfg.siteUrl + '/assets/img/logo.png', areaServed: N }];
  const catCount = k => all.filter(p => p.cat === k).length;

  html(res, layout({ title: `Industrial Valve Manufacturer & Exporter in ${N} — Flowcen Global`, page: 'export', canonical: `/export/${c.slug}`, jsonld: ld,
    bodyAttrs: `data-country="${esc(N)}"`,
    desc: `Flowcen Global supplies ball, gate, globe, check and butterfly valves to ${N}${cities.length ? ` — ${cities.slice(0, 3).join(', ')}` : ''}. API / ASME certified, export packed, delivered to ${ports[0] || N}.`, body: `
<header class="cty-hero"><div class="wrap cty-hero-grid">
  <div>
    <div class="crumbs rv"><a href="/">Home</a> / <a href="/export">Export markets</a> / <span>${esc(N)}</span></div>
    <span class="eyebrow rv" style="margin-top:22px">${esc(c.region)} · Export market</span>
    <h1 class="rv rv-d1">Industrial valve manufacturer &amp; exporter in <em>${esc(N)}</em></h1>
    <p class="rv rv-d2">${esc(intro)}</p>
    <div class="hero-ctas rv rv-d3"><a href="#contact" class="btn btn-primary">Get a quote for ${esc(N)} ${ARROW}</a><a href="/products" class="btn btn-ghost">View all products</a></div>
  </div>
  <aside class="ship-card rv rv-d2">
    <h3>Shipping to ${esc(N)}</h3>
    ${ports.length ? `<div><small>Main ports</small><p>${ports.map(esc).join(' · ')}</p></div>` : ''}
    ${cities.length ? `<div><small>Cities we deliver to</small><p>${cities.map(esc).join(' · ')}</p></div>` : ''}
    <div><small>Trade terms</small><p>EXW · FOB India · CIF · DAP</p></div>
    <div><small>Documents</small><p>Invoice, packing list, certificate of origin, EN 10204 3.1 MTC, test reports</p></div>
  </aside>
</div></header>

<section class="cty-stats"><div class="wrap">
  <div><b>${all.length}+</b><span>valve models</span></div>
  <div><b>1/4" – 48"</b><span>size range</span></div>
  <div><b>150 – 2500</b><span>ASME pressure class</span></div>
  <div><b>100%</b><span>pressure tested (API 598)</span></div>
</div></section>

<section><div class="wrap">
  <div class="sec-head"><div><span class="eyebrow rv">Products</span><h2 class="rv rv-d1">Valves we supply in ${esc(N)}</h2></div><a href="/products" class="btn btn-ghost rv">Full catalogue →</a></div>
  <div class="cty-cats">${Object.entries(T.CATS).filter(([k]) => catCount(k)).map(([k, v], i) => `
    <a class="cty-cat rv${i % 4 ? ' rv-d' + (i % 4 > 2 ? 2 : i % 4) : ''}" href="/products#${k}"><div class="ph"><img src="${esc(imgs[k] || '')}" alt="${esc(v)}" loading="lazy"></div>
    <b>${esc(v)}</b><small>${catCount(k)} models · ${esc(N)}</small></a>`).join('')}</div>
</div></section>

<section class="cty-alt"><div class="wrap cty-split">
  <div><span class="eyebrow rv">Industries</span><h2 class="rv rv-d1">Built for ${esc(N)}'s key industries</h2>
    <p class="rv rv-d2" style="color:var(--muted);margin-top:14px">Every valve is pressure tested before dispatch and supplied with traceable material certificates.</p></div>
  <div class="cty-inds">${c.industries.map(k => IND_COPY[k]).filter(Boolean).map(([t, d]) => `<div class="rv"><h4>${esc(t)}</h4><p>${esc(d)}</p></div>`).join('')}</div>
</div></section>

<section><div class="wrap cty-split">
  <div><span class="eyebrow rv">Compliance</span><h2 class="rv rv-d1">Standards &amp; approvals</h2></div>
  <div>
    ${c.standards ? `<div class="cty-note rv"><small>Commonly required in ${esc(N)}</small><p>${esc(c.standards)}</p></div>` : ''}
    <div class="pills rv">${['API 6D', 'API 600', 'API 602', 'API 608', 'API 609', 'ASME B16.34', 'API 598', 'API 607 fire-safe', 'BS 6364', 'NACE MR0175', 'ISO 15848', 'EN 10204 3.1'].map(s => `<span>${s}</span>`).join('')}</div>
  </div>
</div></section>

<section class="cty-alt"><div class="wrap">
  <div class="sec-head"><div><span class="eyebrow rv">How it works</span><h2 class="rv rv-d1">From enquiry to delivery in ${esc(N)}</h2></div></div>
  <div class="cty-steps">
    <div class="rv"><i>01</i><h4>Send your requirement</h4><p>Valve type, size, class, material, end connection and quantity — by form, email or WhatsApp.</p></div>
    <div class="rv rv-d1"><i>02</i><h4>Quotation &amp; datasheet</h4><p>Technical offer with datasheets, drawings and lead time, priced EXW, FOB, CIF or DAP.</p></div>
    <div class="rv rv-d2"><i>03</i><h4>Manufacturing &amp; QA</h4><p>Production, 100% hydro / pneumatic testing and optional third-party inspection.</p></div>
    <div class="rv rv-d3"><i>04</i><h4>Export packing &amp; shipping</h4><p>Seaworthy wooden boxes, full documents and shipment to ${esc(ports[0] || N)}.</p></div>
  </div>
</div></section>

<section><div class="wrap cty-split">
  <div><span class="eyebrow rv">FAQ</span><h2 class="rv rv-d1">Questions from buyers in ${esc(N)}</h2></div>
  <div class="faq">${faq.map(([q, a]) => `<details class="rv"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
</div></section>

${same.length ? `<section style="padding-top:0"><div class="wrap"><h3 class="region-h" style="font-size:20px">We also export to other ${esc(c.region)} countries</h3>
<div class="region-jump">${same.map(x => `<a href="/export/${esc(x.slug)}">${esc(x.name)}</a>`).join('')}<a href="/export">All countries →</a></div></div></section>` : ''}` }));
});

// ---------- SEO ----------
router.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: ${cfg.adminPath}/\nDisallow: /api/\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`));
router.get('/sitemap.xml', (req, res) => {
  const u = (loc, lastmod) => `<url><loc>${esc(cfg.siteUrl + loc)}</loc>${lastmod ? `<lastmod>${esc(String(lastmod).slice(0, 10))}</lastmod>` : ''}</url>`;
  const urls = [u('/'), u('/about'), u('/products'), u('/blog'), u('/export'),
    ...products.all().map(p => u('/product/' + p.id, p.updated_at)),
    ...posts.published().map(p => u('/blog/' + p.slug, p.updated_at)),
    ...countries.all().map(c => u('/export/' + c.slug, c.updated_at))];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});

module.exports = { router, notFound, layout };
