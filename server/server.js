// Flowcen Global website server.  Start: npm start
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cfg = require('./config');
const { products } = require('./db');

if (!products.count()) require('./seed'); // first run: load the starting catalogue

const app = express();
app.disable('x-powered-by');
if (cfg.trustProxy) app.set('trust proxy', /^\d+$/.test(cfg.trustProxy) ? Number(cfg.trustProxy) : cfg.trustProxy);

const ts = cfg.turnstile.siteKey ? ['https://challenges.cloudflare.com'] : [];
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", ...ts],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'", ...ts],
      'frame-src': ts.length ? ts : ["'none'"],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'upgrade-insecure-requests': cfg.isProd ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
  strictTransportSecurity: cfg.isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use((req, res, next) => { res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'); next(); });

// General limit against scrapers / floods: 600 requests per 5 minutes per IP
app.use(rateLimit({ windowMs: 5 * 60e3, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }));

app.use('/api', require('./api'));
app.use(cfg.adminPath, require('./admin'));
const { router: pages, notFound } = require('./pages');
app.use(pages);

// Clean URLs: /about.html -> /about
app.get(/^\/(about|products)\.html$/, (req, res) => res.redirect(301, '/' + req.params[0]));
app.use('/uploads', express.static(cfg.UPLOADS, { maxAge: '30d', immutable: true, index: false, dotfiles: 'deny',
  setHeaders: res => res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'") }));
app.use(express.static(cfg.PUBLIC, { extensions: ['html'], index: false, dotfiles: 'deny',
  setHeaders: (res, file) => res.set('Cache-Control', /\.(webp|png|jpg|svg|woff2?)$/.test(file) ? 'public, max-age=604800' : 'no-cache') }));

app.use((req, res) => notFound(res));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.too.large') return res.status(413).send('Request too large');
  res.status(500).send('Something went wrong.');
});

app.listen(cfg.port, () => {
  console.log(`Flowcen Global running at http://localhost:${cfg.port}`);
  console.log(`Admin panel: http://localhost:${cfg.port}${cfg.adminPath}`);
});
