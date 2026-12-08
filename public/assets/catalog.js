// Product catalogue: filters, search, sort, quick view and enquiry list
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const state = {cat:new Set(), cls:new Set(), mat:new Set(), op:new Set(), ind:new Set(), svc:new Set(), size:0, q:'', sort:'featured', view:'grid'};
let enquiry = [];
try { enquiry = JSON.parse(localStorage.getItem('fg-enquiry') || '[]').filter(id => PRODUCTS.some(p => p.id === id)); } catch (e) {}
const saveEnq = () => { try { localStorage.setItem('fg-enquiry', JSON.stringify(enquiry)); } catch (e) {} };
const GROUPS = [
  ['cat','Product type',CATS],['svc','Service',SVCS],['cls','Pressure class',Object.fromEntries(CLASSES.map(c=>[c,c==='PN10–40'?c:'Class '+c]))],
  ['mat','Material',MATS],['op','Operation',OPS],['ind','Industry',INDS]
];

// ---- category tiles
const firstImg = c => (PRODUCTS.find(p => p.cat === c) || {}).img;
const imgOf = id => (PRODUCTS.find(p => p.id === id) || {}).img || '/assets/img/logo.png';
$('#cat-tiles').innerHTML = `<button class="tile on" data-c=""><span class="tile-all">${PRODUCTS.length}</span><b>All products</b></button>` +
  Object.entries(CATS).filter(([k]) => firstImg(k)).map(([k,v]) => `<button class="tile" data-c="${k}"><img src="${firstImg(k)}" alt=""><b>${v}</b><small>${PRODUCTS.filter(p=>p.cat===k).length} items</small></button>`).join('');
$$('#cat-tiles .tile').forEach(t => t.onclick = () => { state.cat.clear(); if (t.dataset.c) state.cat.add(t.dataset.c); syncInputs(); render(); $('#results').scrollIntoView({behavior:'smooth', block:'start'}); });

// ---- sidebar
$('#filter-groups').innerHTML = GROUPS.map(([key,label,opts],i) => `
  <details class="fgroup" ${i<3?'open':''}><summary>${label}<span class="fcount" data-fc="${key}"></span></summary>
  <div class="fopts">${Object.entries(opts).map(([v,l]) => `<label class="fopt"><input type="checkbox" data-k="${key}" value="${v}"><span class="box"></span><span class="lbl">${l}</span><span class="n" data-n="${key}:${v}"></span></label>`).join('')}</div></details>`).join('') + `
  <details class="fgroup" open><summary>Size needed<span class="fcount" id="size-out">Any</span></summary>
  <div class="fopts"><input type="range" id="size" min="0" max="80" step="1" value="0"><div class="range-lbl"><span>Any</span><span>80"</span></div></div></details>`;
$$('#filter-groups input[type=checkbox]').forEach(cb => cb.onchange = () => { const s = state[cb.dataset.k]; cb.checked ? s.add(cb.value) : s.delete(cb.value); render(); });
$('#size').oninput = e => { state.size = +e.target.value; $('#size-out').textContent = state.size ? state.size + '"' : 'Any'; render(); };
$('#q').oninput = e => { state.q = e.target.value.trim().toLowerCase(); render(); };
$('#sort').onchange = e => { state.sort = e.target.value; render(); };
$$('[data-view]').forEach(b => b.onclick = () => { state.view = b.dataset.view; $$('[data-view]').forEach(x => x.classList.toggle('on', x === b)); $('#grid').classList.toggle('list', state.view === 'list'); });
$('#clear-all').onclick = clearAll;
$('#open-filters').onclick = () => document.body.classList.add('filters-open');
$$('[data-close-filters]').forEach(b => b.onclick = () => document.body.classList.remove('filters-open'));

function clearAll(){ ['cat','cls','mat','op','ind','svc'].forEach(k => state[k].clear()); state.size = 0; state.q = ''; $('#q').value = ''; $('#size').value = 0; $('#size-out').textContent = 'Any'; syncInputs(); render(); }
function syncInputs(){
  $$('#filter-groups input[type=checkbox]').forEach(cb => cb.checked = state[cb.dataset.k].has(cb.value));
  const c = state.cat.size === 1 ? [...state.cat][0] : '';
  $$('#cat-tiles .tile').forEach(t => t.classList.toggle('on', t.dataset.c === c && (c || !state.cat.size)));
}

// ---- matching
function match(p, skip){
  const has = (k, arr) => skip === k || !state[k].size || arr.some(v => state[k].has(v));
  return has('cat',[p.cat]) && has('cls',p.cls) && has('mat',p.mat) && has('op',p.op) && has('ind',p.ind) && has('svc',p.svc)
    && (!state.size || (p.size[1] && state.size >= p.size[0] && state.size <= p.size[1]))
    && (!state.q || (p.name + ' ' + p.desc + ' ' + p.design + ' ' + CATS[p.cat]).toLowerCase().includes(state.q));
}

// ---- render
function render(){
  let list = PRODUCTS.filter(p => match(p));
  if (state.sort === 'az') list.sort((a,b) => a.name.localeCompare(b.name));
  if (state.sort === 'size') list.sort((a,b) => b.size[1] - a.size[1]);
  if (state.sort === 'class') list.sort((a,b) => b.cls.length - a.cls.length);

  // live counts per option (faceted)
  GROUPS.forEach(([key,,opts]) => {
    const base = PRODUCTS.filter(p => match(p, key));
    Object.keys(opts).forEach(v => { const n = base.filter(p => (key==='cat'?[p.cat]:p[key]).includes(v)).length, el = document.querySelector(`[data-n="${key}:${v}"]`);
      el.textContent = n; el.closest('.fopt').classList.toggle('zero', !n); });
    const fc = document.querySelector(`[data-fc="${key}"]`); fc.textContent = state[key].size || '';
  });

  $('#count').innerHTML = `<b>${list.length}</b> of ${PRODUCTS.length} products`;
  const active = [];
  GROUPS.forEach(([key,,opts]) => state[key].forEach(v => active.push([key,v,opts[v]])));
  if (state.size) active.push(['size',state.size,`Size ${state.size}"`]);
  if (state.q) active.push(['q',state.q,`“${state.q}”`]);
  $('#chips').innerHTML = active.map(([k,v,l]) => `<button class="achip" data-k="${k}" data-v="${v}">${l}<span>×</span></button>`).join('') + (active.length ? `<button class="achip clear" id="chip-clear">Clear all</button>` : '');
  $$('.achip[data-k]').forEach(c => c.onclick = () => { const k = c.dataset.k;
    if (k === 'size') { state.size = 0; $('#size').value = 0; $('#size-out').textContent = 'Any'; } else if (k === 'q') { state.q = ''; $('#q').value = ''; } else state[k].delete(c.dataset.v);
    syncInputs(); render(); });
  $('#chip-clear') && ($('#chip-clear').onclick = clearAll);
  $('#mobile-count').textContent = active.length ? `(${active.length})` : '';
  $('#apply-btn').textContent = `Show ${list.length} products`;
  syncInputs();

  const grid = $('#grid');
  grid.innerHTML = list.map((p,i) => `
    <a class="pc" href="/product/${p.id}" style="--d:${Math.min(i,8)*40}ms" data-id="${p.id}">
      <div class="pc-ph"><span class="pc-cat">${CATS[p.cat]}</span>
        ${(typeof GALLERY !== 'undefined' && GALLERY[p.id]?.length) ? `<span class="pc-photos">${GALLERY[p.id].length + 1} photos</span>` : ''}
        <img src="${p.img}" alt="${p.name}" loading="lazy">
        <span class="pc-quick">View details</span></div>
      <div class="pc-body">
        <h3>${p.name}</h3><p class="pc-desc">${p.desc}</p>
        <dl class="pc-spec"><div><dt>Size</dt><dd>${fmtSize(p.size)}</dd></div><div><dt>Class</dt><dd>${p.cls.length ? (p.cls[0]==='PN10–40'?'PN10–40':p.cls[0] + (p.cls.length>1?' – '+p.cls[p.cls.length-1].replace('PN10–40','PN'):'')) : '—'}</dd></div><div><dt>Standard</dt><dd>${p.design.split(' / ')[0]}</dd></div></dl>
        <div class="pc-tags">${p.svc.map(s=>`<span>${SVCS[s]}</span>`).join('')}</div>
        <div class="pc-act"><span class="pc-more">View details →</span>
          <button type="button" class="pc-add ${enquiry.includes(p.id)?'added':''}" data-add="${p.id}" aria-label="Add to enquiry">${enquiry.includes(p.id)?'✓ Added':'+ Enquiry'}</button></div>
      </div></a>`).join('');
  $('#empty').style.display = list.length ? 'none' : 'block';
  $$('[data-add]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); toggleEnq(b.dataset.add); });
  updateEnqBar();
}

// ---- quick view
function openQuick(id){
  const p = PRODUCTS.find(x => x.id === id), inE = enquiry.includes(id);
  const row = (k,v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
  $('#qv-body').innerHTML = `
    <div class="qv-img"><img src="${p.img}" alt=""></div>
    <div class="qv-info"><span class="eyebrow">${CATS[p.cat]}</span><h2>${p.name}</h2><p>${p.desc}</p>
      <table class="spec">${row('Size range',fmtSize(p.size))}${row('Pressure class',p.cls.map(c=>c==='PN10–40'?c:c+'#').join(', '))}
        ${row('Materials',p.mat.map(m=>MATS[m]).join(', '))}${row('End connection',p.ends)}${row('Design standard',p.design)}${row('Testing',p.test)}
        ${row('Operation',p.op.map(o=>OPS[o]).join(', '))}${row('Industries',p.ind.map(i=>INDS[i]).join(', '))}</table>
      <div class="qv-act"><button class="btn btn-primary" data-add2="${p.id}">${inE?'✓ In enquiry list':'Add to enquiry'}</button><a class="btn btn-ghost" href="#contact" data-close>Ask an engineer</a></div>
    </div>`;
  $('[data-add2]').onclick = e => { toggleEnq(id); e.target.textContent = enquiry.includes(id) ? '✓ In enquiry list' : 'Add to enquiry'; };
  $('#qv [data-close]') && $$('#qv [data-close]').forEach(b => b.addEventListener('click', closeQuick));
  $('#qv').classList.add('open'); document.body.style.overflow = 'hidden';
}
function closeQuick(){ $('#qv').classList.remove('open'); document.body.style.overflow = ''; }
$$('[data-qv-close]').forEach(b => b.onclick = closeQuick);
addEventListener('keydown', e => { if (e.key === 'Escape') { closeQuick(); document.body.classList.remove('filters-open'); } });

// ---- enquiry list
function toggleEnq(id){ enquiry = enquiry.includes(id) ? enquiry.filter(x => x !== id) : [...enquiry, id]; saveEnq();
  $$(`[data-add="${id}"]`).forEach(b => { const on = enquiry.includes(id); b.classList.toggle('added', on); b.textContent = on ? '✓ Added' : '+ Enquiry'; });
  updateEnqBar(); }
function updateEnqBar(){
  const bar = $('#enq-bar'); bar.classList.toggle('show', enquiry.length > 0);
  $('#enq-n').textContent = enquiry.length;
  $('#enq-thumbs').innerHTML = enquiry.slice(0,4).map(id => `<img src="${imgOf(id)}" alt="">`).join('');
}
$('#enq-go').onclick = () => {
  const ta = document.querySelector('#contact textarea');
  if (ta) ta.value = 'Enquiry for:\n' + enquiry.map(id => '• ' + PRODUCTS.find(p => p.id === id).name).join('\n') + '\n\nSize / class / quantity: ';
  document.getElementById('contact').scrollIntoView({behavior:'smooth'});
};
if (location.hash === '#enquire') setTimeout(() => $('#enq-go').click(), 400);
$('#enq-clear').onclick = () => { enquiry = []; saveEnq(); render(); };

// ---- deep links from home page (/products#ball, #forged, #pneumatic …)
const h = location.hash.slice(1);
if (CATS[h]) state.cat.add(h);
else if (SVCS[h]) state.svc.add(h);
else if (h === 'pneumatic' || h === 'electric') state.op.add(h);
else if (h === 'wear') state.svc.add('wear');
render();
})();
