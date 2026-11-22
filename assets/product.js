// Product detail page: product.html?id=<product id>
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const id = new URLSearchParams(location.search).get('id');
const p = PRODUCTS.find(x => x.id === id) || PRODUCTS[0];
const ov = OVERVIEW[p.id] || {ov:[p.desc], feat:[]};
const imgs = [`assets/img/p/${p.id}.webp`, ...(GALLERY[p.id] || []).map(g => `assets/img/p/g/${g}.webp`)];
const clsTxt = p.cls.map(c => c === 'PN10–40' ? c : 'Class ' + c).join(', ') || '—';
let enquiry = []; try { enquiry = JSON.parse(localStorage.getItem('fg-enquiry') || '[]'); } catch (e) {}

document.title = `${p.name} — Flowcen Global`;
$('#crumbs').innerHTML = `<a href="index.html">Home</a> / <a href="products.html">Products</a> / <a href="products.html#${p.cat}">${CATS[p.cat]}</a> / <span>${p.name}</span>`;
$('#pd-cat').textContent = CATS[p.cat];
$('#pd-name').textContent = p.name;
$('#pd-desc').textContent = p.desc;
const ansi = p.cls.filter(c => c !== 'PN10–40');
const clsShort = !p.cls.length ? '—' : !ansi.length ? 'PN10–40' : ansi.length === 1 ? ansi[0] + '#' : `${ansi[0]}# – ${ansi.at(-1)}#`;
$('#pd-keys').innerHTML = [['Size', fmtSize(p.size)], ['Pressure class', clsShort], ['Design', p.design.split(' / ')[0]]]
  .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
$('#pd-feat').innerHTML = ov.feat.map(f => `<li>${f}</li>`).join('');

// ---- gallery
let cur = 0;
$('#gal-track').innerHTML = imgs.map((s, i) => `<div class="gal-slide"><img src="${s}" alt="${p.name} — photo ${i + 1}" ${i ? 'loading="lazy"' : ''}></div>`).join('');
$('#gal-thumbs').innerHTML = imgs.map((s, i) => `<button class="gal-th" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${s}" alt=""></button>`).join('');
const many = imgs.length > 1;
$$('.gal-nav').forEach(b => b.hidden = !many);
$('#gal-thumbs').hidden = !many;
function go(i){ cur = (i + imgs.length) % imgs.length;
  $('#gal-track').style.transform = `translateX(${-cur * 100}%)`;
  $$('.gal-th').forEach((t, j) => t.classList.toggle('on', j === cur));
  $('#gal-count').textContent = `${cur + 1} / ${imgs.length}`;
  $('#lb-img').src = imgs[cur]; $('#lb-count').textContent = `${cur + 1} / ${imgs.length}`;
  const th = $$('.gal-th')[cur]; th && th.scrollIntoView({block:'nearest', inline:'nearest', behavior:'smooth'}); }
$$('.gal-th').forEach(t => t.onclick = () => go(+t.dataset.i));
$$('[data-step]').forEach(b => b.onclick = e => { e.stopPropagation(); go(cur + +b.dataset.step); });

// hover zoom (desktop)
const main = $('#gal-main');
main.addEventListener('mousemove', e => { if (matchMedia('(hover:none)').matches) return;
  const r = main.getBoundingClientRect(), img = $$('.gal-slide img')[cur];
  img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; img.classList.add('zoom'); });
main.addEventListener('mouseleave', () => $$('.gal-slide img').forEach(i => i.classList.remove('zoom')));
// swipe (mobile)
let sx = null;
main.addEventListener('touchstart', e => sx = e.touches[0].clientX, {passive:true});
main.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); sx = null; });
// lightbox
const lb = $('#lb');
const openLb = () => { lb.classList.add('open'); document.body.style.overflow = 'hidden'; };
const closeLb = () => { lb.classList.remove('open'); document.body.style.overflow = ''; };
$('#gal-full').onclick = e => { e.stopPropagation(); openLb(); };
main.addEventListener('click', e => { if (!e.target.closest('button')) openLb(); });
$('.lb-x').onclick = closeLb;
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); });
go(0);

// ---- tabs
$('#tab-overview').innerHTML = `
  <div class="ov-grid">
    <div class="ov-text"><h2>About the ${p.name}</h2>${ov.ov.map(t => `<p>${t}</p>`).join('')}
      <p>Every Flowcen valve is inspected at each production stage and pressure tested before dispatch. Share your size, pressure class, material and end connection, and our engineers will recommend the right configuration.</p></div>
    <div class="ov-feat"><h3>Key features</h3>${ov.feat.map((f, i) => `<div class="ov-f"><span>0${i + 1}</span><p>${f}</p></div>`).join('')}</div>
  </div>`;
const row = (k, v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
$('#tab-specs').innerHTML = `<div class="spec-wrap"><h2>Technical specifications</h2>
  <table class="spec spec-lg">${row('Product', p.name)}${row('Size range', fmtSize(p.size))}${row('Pressure class', clsTxt)}
  ${row('Body materials', p.mat.map(m => MATS[m]).join(', ') || '—')}${row('End connections', p.ends)}${row('Design standard', p.design)}
  ${row('Testing standard', p.test)}${row('Operation', p.op.map(o => OPS[o]).join(', '))}${row('Special service', p.svc.map(s => SVCS[s]).join(', '))}</table>
  <p class="spec-note">Typical range shown. Other sizes, materials and standards can be built on request.</p></div>`;
$('#tab-apps').innerHTML = `<h2>Where it is used</h2><div class="apps">${p.ind.map(i => `<div class="app"><b>${INDS[i]}</b></div>`).join('')}</div>
  <div class="checklist"><h3>Quick enquiry checklist</h3><ul><li>Size &amp; pressure class</li><li>Media and temperature</li><li>Body &amp; trim material</li><li>End connection (RF / RTJ / BW / SW)</li><li>Operation (manual / gear / actuated)</li><li>Special needs (NACE, fire-safe, low emission)</li></ul></div>`;
$$('[data-tab]').forEach(b => b.onclick = () => {
  $$('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  $$('.tabpane').forEach(x => x.classList.toggle('on', x.id === 'tab-' + b.dataset.tab));
});

// ---- enquiry
const addBtn = $('#pd-add');
const syncAdd = () => { const on = enquiry.includes(p.id); addBtn.textContent = on ? '✓ In enquiry list' : '+ Add to enquiry list'; addBtn.classList.toggle('added', on); };
addBtn.onclick = () => { enquiry = enquiry.includes(p.id) ? enquiry.filter(x => x !== p.id) : [...enquiry, p.id];
  try { localStorage.setItem('fg-enquiry', JSON.stringify(enquiry)); } catch (e) {} syncAdd(); };
syncAdd();
$('#pd-quote').onclick = () => { const ta = document.querySelector('#contact textarea');
  if (ta) ta.value = `Enquiry for: ${p.name}\nSize: \nPressure class: \nMaterial: \nQuantity: `;
  document.getElementById('contact').scrollIntoView({behavior:'smooth'}); };

// ---- related + prev/next
const rel = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 3);
const fill = rel.length < 3 ? PRODUCTS.filter(x => x.cat !== p.cat && x.ind.some(i => p.ind.includes(i))).slice(0, 3 - rel.length) : [];
$('#rel-cat').textContent = CATS[p.cat];
$('#rel-all').href = 'products.html#' + p.cat;
$('#related').innerHTML = [...rel, ...fill].map(r => `
  <a class="pc" href="product.html?id=${r.id}"><div class="pc-ph"><span class="pc-cat">${CATS[r.cat]}</span><img src="assets/img/p/${r.id}.webp" alt="${r.name}" loading="lazy"><span class="pc-quick">View details</span></div>
  <div class="pc-body"><h3>${r.name}</h3><p class="pc-desc">${r.desc}</p><div class="pc-act"><span class="pc-more">View details →</span></div></div></a>`).join('');
const idx = PRODUCTS.indexOf(p), pr = PRODUCTS[(idx - 1 + PRODUCTS.length) % PRODUCTS.length], nx = PRODUCTS[(idx + 1) % PRODUCTS.length];
$('#pd-pn').innerHTML = `<a href="product.html?id=${pr.id}"><small>← Previous</small><b>${pr.name}</b></a><a href="product.html?id=${nx.id}" class="r"><small>Next →</small><b>${nx.name}</b></a>`;
})();
