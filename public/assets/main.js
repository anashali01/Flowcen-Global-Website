// ===== WhatsApp settings — put your number here (country code + number, no + or spaces) =====
const WHATSAPP_NUMBER = '919265502745';
const WHATSAPP_MESSAGE = 'Hello Flowcen Global, I would like to enquire about your industrial valves. Please share details and a quotation.';
const WHATSAPP_PRODUCT_MESSAGE = 'Hello Flowcen Global, I am interested in the {product}. Please share the price, datasheet and delivery time.';

// Shared header + footer (one place to edit for all pages)
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const page = document.body.dataset.page;
const links = [['/','Home','home'],['/about','About Us','about'],['/products','Products','products'],['/export','Export Markets','export'],['/blog','Blog','blog']];

document.getElementById('site-header').outerHTML = `
<header class="header" id="hdr"><div class="wrap">
  <a href="/" class="logo"><img src="/assets/img/logo.png" alt="Flowcen Global"></a>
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
    <form class="enq-form" id="enq-form" novalidate>
      <div class="ef-row"><input name="name" placeholder="Your name *" required maxlength="80" autocomplete="name"><input name="email" type="email" placeholder="Email address *" required maxlength="120" autocomplete="email"></div>
      <div class="ef-row"><input name="phone" type="tel" placeholder="Phone / WhatsApp" maxlength="30" autocomplete="tel"><input name="country" placeholder="Country" maxlength="60" autocomplete="country-name"></div>
      <input name="company" placeholder="Company" maxlength="120" autocomplete="organization">
      <textarea name="message" rows="3" placeholder="Valve type, size, class, quantity… *" required maxlength="3000"></textarea>
      <div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="ef-cf"></div>
      <p class="ef-msg" role="status"></p>
      <button class="btn btn-light" style="justify-content:center">Send Inquiry ${ARROW}</button>
    </form>
  </div></div></section>
<footer class="footer"><div class="wrap">
  <div class="footer-grid">
    <div><img src="/assets/img/logo-light.png" alt="Flowcen Global">
      <p style="max-width:300px;font-size:15px">Industrial valves, strainers and flow-control solutions engineered for oil &amp; gas, chemical, power and water industries.</p></div>
    <div><h5>Company</h5><ul>${links.map(l=>`<li><a href="${l[0]}">${l[1]}</a></li>`).join('')}</ul></div>
    <div><h5>Products</h5><ul><li><a href="/products#ball">Ball Valve</a></li><li><a href="/products#gate">Gate Valve</a></li><li><a href="/products#butterfly">Butterfly Valve</a></li><li><a href="/products#check">Check Valve</a></li><li><a href="/products#strainer">Strainer</a></li><li><a href="/export">Countries we export to</a></li></ul></div>
    <div><h5>Contact</h5><ul><li><a href="tel:+919265502745">+91 92655 02745</a></li><li><a href="https://wa.me/919265502745" target="_blank" rel="noopener">WhatsApp us</a></li><li>sales@flowcenglobal.com</li><li>Your factory address, City, India</li></ul></div>
  </div>
  <div class="bottom"><span>© ${new Date().getFullYear()} Flowcen Global. All rights reserved.</span><span>ISO 9001 · API 6D · API 600 · CE</span></div>
</div></footer>`;

// Floating WhatsApp button (all pages)
document.body.insertAdjacentHTML('beforeend', `
<a class="wa" id="wa" href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp">
  <span class="wa-tip">Chat with us</span>
  <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9 3 3.3 8.68 3.3 15.7c0 2.24.59 4.43 1.7 6.36L3.2 29l7.1-1.86a12.7 12.7 0 0 0 5.74 1.39h.01c7.03 0 12.75-5.69 12.75-12.7C28.8 8.68 23.07 3 16.04 3zm0 23.37h-.01c-1.9 0-3.77-.51-5.4-1.48l-.39-.23-4.21 1.1 1.12-4.1-.25-.42a10.5 10.5 0 0 1-1.62-5.6C5.28 9.84 10.1 5.05 16.05 5.05c2.88 0 5.58 1.12 7.62 3.15a10.6 10.6 0 0 1 3.15 7.53c0 5.86-4.82 10.64-10.78 10.64zm5.9-7.97c-.32-.16-1.91-.94-2.2-1.05-.3-.11-.51-.16-.73.16-.21.32-.84 1.05-1.03 1.27-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.6-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.21 0-.56.08-.86.4-.3.32-1.13 1.1-1.13 2.69s1.16 3.12 1.32 3.33c.16.21 2.28 3.47 5.52 4.87.77.33 1.37.53 1.84.68.77.24 1.48.21 2.03.13.62-.09 1.91-.78 2.18-1.53.27-.75.27-1.4.19-1.53-.08-.13-.29-.21-.62-.37z"/></svg>
</a>`);
document.getElementById('wa').addEventListener('click', e => {
  const prod = document.getElementById('pd-name')?.textContent;
  const msg = prod ? WHATSAPP_PRODUCT_MESSAGE.replace('{product}', prod) + '\n' + location.href.split('#')[0] : WHATSAPP_MESSAGE;
  e.currentTarget.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
});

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
    <div class="pills">${d[3].map(p=>`<span>${p}</span>`).join('')}</div></div><img class="fade-swap" src="/assets/img/${d[2]}.webp" alt="">`; }

// Blog category chips
const fbtns = document.querySelectorAll('.blog-filters button');
fbtns.forEach(b => b.onclick = () => {
  fbtns.forEach(x => x.classList.remove('on')); b.classList.add('on');
  document.querySelectorAll('.blog-grid .post').forEach(p => p.classList.toggle('hide', b.dataset.f !== 'all' && p.dataset.g !== b.dataset.f));
});

// ===== Enquiry form (anti-spam: signed time token + hidden honeypot + server checks) =====
(() => {
  const form = document.getElementById('enq-form'); if (!form) return;
  const msg = form.querySelector('.ef-msg'), btn = form.querySelector('button');
  const country = document.body.dataset.country; if (country) form.country.value = country;
  let token = null, cfToken = '';
  const getToken = () => fetch('/api/form-token', {credentials:'same-origin'}).then(r => r.json()).then(d => {
    token = d.t;
    if (d.turnstile && !window.turnstile) { // optional Cloudflare Turnstile
      window.onTurnstile = () => turnstile.render(form.querySelector('.ef-cf'), {sitekey: d.turnstile, theme: 'dark', callback: t => cfToken = t});
      const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstile'; sc.async = true; document.head.appendChild(sc);
    }
  }).catch(() => {});
  // Load the token when the form comes near the screen (or on first focus)
  const tio = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { tio.disconnect(); if (!token) getToken(); } }, {rootMargin: '600px'});
  tio.observe(form); form.addEventListener('focusin', () => { if (!token) getToken(); }, {once: true});
  const show = (t, ok) => { msg.textContent = t; msg.className = 'ef-msg ' + (ok ? 'ok' : 'bad'); };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (d.name.trim().length < 2) return show('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return show('Please enter a valid email address.');
    if (d.message.trim().length < 10) return show('Please describe your requirement (at least 10 characters).');
    if (!token) await getToken();
    btn.disabled = true; show('Sending…', true);
    try {
      const r = await fetch('/api/enquiry', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...d, t: token, cf: cfToken, product: document.getElementById('pd-name')?.textContent || '', page: location.pathname})});
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { form.innerHTML = '<h3>Thank you! Your enquiry has been received.</h3><p style="margin-top:10px">Our team will reply within one working day. For urgent needs, message us on WhatsApp.</p>'; return; }
      show(j.error || 'Could not send. Please try again or contact us on WhatsApp.');
      if (/expired|refresh/i.test(j.error || '')) { token = null; getToken(); }
    } catch (err) { show('Network error. Please try again or contact us on WhatsApp.'); }
    btn.disabled = false;
  });
})();
