// Shared header + footer (one place to edit for all pages)
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const page = document.body.dataset.page;
const links = [['index.html','Home','home'],['about.html','About Us','about'],['products.html','Products','products'],['blog.html','Blog','blog']];

document.getElementById('site-header').outerHTML = `
<header class="header" id="hdr"><div class="wrap">
  <a href="index.html" class="logo"><img src="assets/img/logo.png" alt="Flowcen Global"></a>
  <nav class="nav">${links.map(l=>`<a href="${l[0]}" class="${l[2]===page?'active':''}">${l[1]}</a>`).join('')}
    <a href="#contact" class="btn btn-primary">Get a Quote ${ARROW}</a></nav>
  <button class="burger" aria-label="Menu"><span></span><span></span><span></span></button>
</div></header>`;

document.getElementById('site-footer').outerHTML = `
<section id="contact" style="padding:0"><div class="wrap">
  <div class="cta rv">
    <div><span class="eyebrow" style="color:#fff">Let's talk</span>
      <h2 style="margin-top:14px">Need a valve for your next project?</h2>
      <p>Share size, pressure class, material and end connection. Our team will reply with a quotation and datasheet.</p></div>
    <form onsubmit="event.preventDefault();this.innerHTML='<h3>Thank you! We will get back to you shortly.</h3>'">
      <input placeholder="Your name" required><input type="email" placeholder="Email address" required>
      <textarea rows="3" placeholder="Valve type, size, class, quantity…"></textarea>
      <button class="btn btn-light" style="justify-content:center">Send Inquiry ${ARROW}</button>
    </form>
  </div></div></section>
<footer class="footer"><div class="wrap">
  <div class="footer-grid">
    <div><img src="assets/img/logo-light.png" alt="Flowcen Global">
      <p style="max-width:300px;font-size:15px">Industrial valves, strainers and flow-control solutions engineered for oil &amp; gas, chemical, power and water industries.</p></div>
    <div><h5>Company</h5><ul>${links.map(l=>`<li><a href="${l[0]}">${l[1]}</a></li>`).join('')}</ul></div>
    <div><h5>Products</h5><ul><li><a href="products.html#ball">Ball Valve</a></li><li><a href="products.html#gate">Gate Valve</a></li><li><a href="products.html#butterfly">Butterfly Valve</a></li><li><a href="products.html#check">Check Valve</a></li><li><a href="products.html#strainer">Strainer</a></li></ul></div>
    <div><h5>Contact</h5><ul><li>+91 00000 00000</li><li>sales@flowcenglobal.com</li><li>Your factory address, City, India</li></ul></div>
  </div>
  <div class="bottom"><span>© ${new Date().getFullYear()} Flowcen Global. All rights reserved.</span><span>ISO 9001 · API 6D · API 600 · CE</span></div>
</div></footer>`;

// Header behaviour
const hdr = document.getElementById('hdr');
const onScroll = () => hdr.classList.toggle('scrolled', scrollY > 20);
addEventListener('scroll', onScroll, {passive:true}); onScroll();
document.querySelector('.burger').onclick = () => document.body.classList.toggle('menu-open');
document.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-open')));

// Reveal on scroll
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.12});
document.querySelectorAll('.rv').forEach(el => io.observe(el));

// Animated counters
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const el = e.target, end = +el.dataset.count, t0 = performance.now(), sup = el.querySelector('sup');
  const tick = t => { const p = Math.min((t - t0) / 1600, 1), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
    el.firstChild.nodeValue = v.toLocaleString(); if (p < 1) requestAnimationFrame(tick); };
  if (!el.firstChild || el.firstChild.nodeType !== 3) el.prepend(document.createTextNode('0'));
  requestAnimationFrame(tick); sup;
}), {threshold:.5});
document.querySelectorAll('[data-count]').forEach(el => co.observe(el));

// Word rotator
document.querySelectorAll('.rotator').forEach(r => {
  const s = [...r.children]; let i = 0; s[0].classList.add('on');
  setInterval(() => { s[i].classList.remove('on'); s[i].classList.add('out'); const p = s[i];
    setTimeout(() => p.classList.remove('out'), 600); i = (i + 1) % s.length; s[i].classList.add('on'); }, 2600);
});

// Hero product slideshow
const hs = document.querySelectorAll('.hero-slides img');
if (hs.length) { let i = 0; hs[0].classList.add('on');
  setInterval(() => { hs[i].classList.remove('on'); i = (i + 1) % hs.length; hs[i].classList.add('on');
    const lbl = document.getElementById('hero-label'); if (lbl) lbl.textContent = hs[i].alt; }, 3200); }

// Hero cursor glow
const hero = document.querySelector('.hero'), glow = document.querySelector('.glow');
if (hero && glow) hero.addEventListener('mousemove', e => { const r = hero.getBoundingClientRect();
  glow.style.left = (e.clientX - r.left) + 'px'; glow.style.top = (e.clientY - r.top) + 'px'; });

// Featured slider
const feat = document.querySelector('.feat');
document.querySelectorAll('[data-slide]').forEach(b => b.onclick = () => {
  const card = feat.querySelector('.pcard'); feat.scrollBy({left: (+b.dataset.slide) * (card.offsetWidth + 18), behavior:'smooth'});
});

// Industries tabs
const IND = {
  oil:['Oil & Gas','Trunnion ball valves, API 600 gate valves and ESD valves for upstream, midstream and pipeline service.','trunnion',['API 6D','Class 150–2500','Pig launchers','ESDV']],
  chem:['Chemical & Petrochemical','Corrosion-resistant stainless, duplex and PTFE-lined valves for aggressive media and acid service.','plug',['PTFE lined','HF acid service','Duplex / SDSS','Plug valves']],
  lng:['Cryogenics & LNG','Extended-bonnet cryogenic valves tested down to −196 °C for LNG terminals and industrial gases.','cryogenic',['BS 6364','SS316 / LF2','Top-entry ball','−196 °C']],
  power:['Power & Steam','Pressure-seal globe, gate and check valves, steam traps and desuperheaters for boiler plants.','bellow',['Pressure seal','F91 / WC9','Bellow seal','Steam traps']],
  water:['Water & Desalination','Resilient-seated gate valves, butterfly valves and strainers for water, wastewater and desalination.','resilient',['EN 593','BS 5163','DI / Bronze','PN10–PN25']],
  mining:['Mining & Slurry','Knife gate and wear-resistant valves built to handle abrasive slurry and pulp service.','wear',['Knife gate','DN50–DN1200','Slurry service','Pulp & paper']]
};
const panel = document.querySelector('.ind-panel');
document.querySelectorAll('.ind-list li').forEach(li => li.addEventListener('mouseenter', act));
document.querySelectorAll('.ind-list li').forEach(li => li.addEventListener('click', act));
function act(){ const d = IND[this.dataset.k]; if (!d || this.classList.contains('on')) return;
  document.querySelectorAll('.ind-list li').forEach(x => x.classList.remove('on')); this.classList.add('on');
  panel.innerHTML = `<div class="fade-swap"><span class="eyebrow">Industry</span><h3>${d[0]}</h3><p>${d[1]}</p>
    <div class="pills">${d[3].map(p=>`<span>${p}</span>`).join('')}</div></div><img class="fade-swap" src="assets/img/${d[2]}.webp" alt="">`; }

// Simple chip filter (blog page) — the products page uses catalog.js
const fbtns = document.querySelectorAll('.filters button'), prods = document.querySelectorAll('.prod'), q = null;
function applyFilter(){
  const f = document.querySelector('.filters button.on')?.dataset.f || 'all', t = (q?.value || '').toLowerCase(); let n = 0;
  prods.forEach(p => { const ok = (f === 'all' || p.dataset.g === f) && p.textContent.toLowerCase().includes(t); p.classList.toggle('hide', !ok); n += ok; });
  const em = document.querySelector('.empty'); if (em) em.style.display = n ? 'none' : 'block';
}
fbtns.forEach(b => b.onclick = () => { fbtns.forEach(x => x.classList.remove('on')); b.classList.add('on'); applyFilter(); });
q && q.addEventListener('input', applyFilter);
if (prods.length && location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(() => el.scrollIntoView({block:'center'}), 300); }
