// Admin helpers: delete confirmations, auto URL slug, table search, image previews.
document.querySelectorAll('form[data-confirm]').forEach(f => f.addEventListener('submit', e => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));

const src = document.querySelector('[data-slug-src]'), dst = document.querySelector('[data-slug-dst]');
if (src && dst) {
  let touched = !!dst.value;
  dst.addEventListener('input', () => touched = true);
  src.addEventListener('input', () => {
    if (!touched) dst.value = src.value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  });
}

document.querySelectorAll('[data-filter]').forEach(inp => inp.addEventListener('input', () => {
  const q = inp.value.toLowerCase();
  document.querySelectorAll(inp.dataset.filter).forEach(tr => tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none');
}));

document.querySelectorAll('input[data-preview]').forEach(inp => inp.addEventListener('change', () => {
  const box = inp.closest('label').nextElementSibling;
  box.innerHTML = '';
  [...inp.files].forEach(f => { const img = document.createElement('img'); img.src = URL.createObjectURL(f); box.appendChild(img); });
}));
