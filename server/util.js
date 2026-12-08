// Small shared helpers: HTML escaping, slugs, markdown, image saving.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

// Markdown -> safe HTML (scripts, iframes, event handlers and javascript: links are removed)
function md(src) {
  const html = marked.parse(String(src || ''), { gfm: true, breaks: false });
  return sanitizeHtml(html, {
    allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'em', 'b', 'i', 'u', 's', 'blockquote', 'code', 'pre',
      'ul', 'ol', 'li', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption'],
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title'], th: ['align'], td: ['align'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    transformTags: { a: (tag, attr) => ({ tagName: 'a', attribs: /^https?:/.test(attr.href || '') ? { ...attr, rel: 'noopener nofollow', target: '_blank' } : attr }) },
  });
}
const readMins = text => Math.max(1, Math.round(String(text || '').split(/\s+/).length / 200));
const fmtDate = d => (d ? new Date(d + (d.length === 10 ? 'T00:00:00Z' : 'Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

// Re-encode any uploaded image with sharp: proves it is a real image, strips metadata (EXIF/GPS),
// and saves it as .webp under a random name, so an uploaded file can never run as code.
async function saveImage(buffer, folder, { maxW = 1600, maxH = 1600 } = {}) {
  const sharp = require('sharp');
  const { UPLOADS } = require('./config');
  const meta = await sharp(buffer, { limitInputPixels: 40e6 }).metadata();
  if (!['jpeg', 'png', 'webp', 'gif', 'avif', 'tiff'].includes(meta.format)) throw new Error('Unsupported image type');
  const dir = path.join(UPLOADS, folder);
  fs.mkdirSync(dir, { recursive: true });
  const name = crypto.randomBytes(12).toString('hex') + '.webp';
  await sharp(buffer, { limitInputPixels: 40e6 }).rotate().resize({ width: maxW, height: maxH, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 }).toFile(path.join(dir, name));
  return `/uploads/${folder}/${name}`;
}
// Deletes an uploaded file (only inside /uploads — never touches the original site images)
function deleteUpload(url) {
  const { UPLOADS } = require('./config');
  if (!/^\/uploads\/[a-z-]+\/[a-f0-9]{24}\.webp$/.test(url || '')) return;
  fs.rm(path.join(UPLOADS, url.replace(/^\/uploads\//, '')), { force: true }, () => {});
}

module.exports = { esc, slugify, md, readMins, fmtDate, saveImage, deleteUpload };
