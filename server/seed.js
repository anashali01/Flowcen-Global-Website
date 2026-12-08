// Fills an empty database with the starting products, blog posts and countries.
// Run:  npm run seed            (only adds what is missing)
//       npm run seed -- --force (replaces products, posts and countries with the defaults)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { db, products, posts, countries } = require('./db');
const COUNTRIES = require('./countries-data');

const force = process.argv.includes('--force');
const { slugify } = require('./util');

function loadSeedData() {
  const dir = path.join(__dirname, 'seed-data');
  const code = ['products-data.js', 'gallery-data.js', 'overview-data.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  return vm.runInNewContext(code + '\n;({ PRODUCTS, GALLERY, OVERVIEW })', {});
}

function seedProducts() {
  if (products.count() && !force) return console.log('products: already present, skipped');
  const { PRODUCTS, GALLERY, OVERVIEW } = loadSeedData();
  db.exec('DELETE FROM products');
  PRODUCTS.forEach((p, i) => {
    const ov = OVERVIEW[p.id] || { ov: [p.desc], feat: [] };
    const images = [`/assets/img/p/${p.id}.webp`, ...(GALLERY[p.id] || []).map(g => `/assets/img/p/g/${g}.webp`)];
    products.save({ ...p, overview: ov.ov, features: ov.feat, images, sort: (i + 1) * 10, published: true }, true);
  });
  console.log(`products: ${PRODUCTS.length} added`);
}

const POSTS = [
  { title: 'Trunnion Mounted Ball Valve: Design, Working & Selection', category: 'Product', cover: '/assets/img/hero.webp', featured: 1, date: '2026-11-18',
    excerpt: 'Why trunnion support matters for large sizes and high pressure, how DBB works, and what to specify on your datasheet.',
    body: `In a trunnion mounted ball valve the ball is held by a fixed shaft (the trunnion) at the top and bottom. The seats move towards the ball under spring force and line pressure, instead of the ball moving into the seat. This keeps operating torque low even in large sizes and high pressure classes.

## When to choose trunnion over floating

- **Size:** usually 6" and above in Class 150, and 2" and above in Class 600 and higher.
- **Pressure:** at high differential pressure a floating ball pushes too hard on the downstream seat, so torque and seat wear go up.
- **Automation:** lower torque means a smaller, cheaper actuator.

## Double Block and Bleed (DBB)

With self-relieving seats on both sides, a trunnion valve can seal against pressure from both ends at once. Opening the body bleed then proves that both seats are holding — a standard requirement for pipeline isolation under API 6D.

## What to put on your datasheet

1. Size, pressure class and end connection (RF, RTJ or butt weld)
2. Body, ball and seat materials, plus NACE MR0175 if the service is sour
3. Seat type: SPE / DPE, soft or metal seated
4. Fire-safe (API 607 / API 6FA) and fugitive emission (ISO 15848) needs
5. Operator: gear, pneumatic or electric actuator

Share these details with us and we will reply with a datasheet and quotation.` },
  { title: 'Fire-Safe Ball Valves: What API 607 Really Tests', category: 'Guide', cover: '/assets/img/floating.webp', date: '2026-11-04',
    excerpt: 'Fire-safe design explained, and what to check on the certificate.',
    body: `A soft-seated ball valve seals on PTFE or similar seats. In a fire these seats burn away, so a fire-safe valve needs a **secondary metal-to-metal seal** that takes over.

## What the test does

The valve is closed, pressurised and burned at 750–1000 °C for 30 minutes. Then it is cooled with water and operated once. External and through-seat leakage must stay inside the limits of the standard.

## What to check

- The certificate covers the **same design and size range** that you are buying.
- The edition of API 607 / ISO 10497 on the certificate.
- Graphite body gaskets and stem packing, plus an anti-static device.

Fire-safe is required for most hydrocarbon service. Ask us for the test certificate along with the quotation.` },
  { title: 'Class 150 Gate Valve Dimensions (ASME B16.10)', category: 'Technical', cover: '/assets/img/gate.webp', date: '2026-10-21',
    excerpt: 'Face-to-face and flange dimensions in one quick table.',
    body: `Face-to-face (FTF) dimensions decide whether a replacement valve fits your existing pipeline. For flanged gate valves they come from **ASME B16.10**, and the flange drilling from **ASME B16.5**.

| Size | FTF RF (mm) | Flange OD (mm) | Bolts |
|---|---|---|---|
| 2" | 178 | 152 | 4 × 5/8" |
| 3" | 203 | 191 | 4 × 5/8" |
| 4" | 229 | 229 | 8 × 5/8" |
| 6" | 267 | 279 | 8 × 3/4" |
| 8" | 292 | 343 | 8 × 3/4" |
| 10" | 330 | 406 | 12 × 7/8" |
| 12" | 356 | 483 | 12 × 7/8" |

RTJ ends add length, so always confirm the facing. Contact us for full dimensional drawings.` },
  { title: "Valve Won't Turn After Long Closure? Try This", category: 'Guide', cover: '/assets/img/forged.webp', date: '2026-10-08',
    excerpt: 'Common causes of seized valves and safe ways to free them.',
    body: `Valves that stay in one position for months can become hard to operate. The usual causes are dried packing, scale or debris in the seat area, and corrosion on the stem threads.

## Safe steps

1. **Check the line is safe** — depressurise if the procedure allows it.
2. Loosen the gland nuts a little to reduce packing friction, then re-tighten after operation.
3. For lubricated plug and trunnion ball valves, inject the recommended sealant or flush.
4. Use a proper valve wrench. **Never use a cheater bar** — it can bend the stem or crack the handwheel.
5. Work the valve in small movements back and forth.

## Prevention

Operate critical valves on a schedule, keep stem threads greased, and choose the right trim material for the service.` },
  { title: 'Cryogenic Valves for LNG: BS 6364 Basics', category: 'Technical', cover: '/assets/img/cryogenic.webp', date: '2026-09-23',
    excerpt: 'Extended bonnets, materials and cryogenic testing explained.',
    body: `LNG is stored at about −162 °C. Valves in this service need special design so the stem packing stays warm and the seats still seal when the metal shrinks.

## Key design features

- **Extended bonnet:** keeps the packing away from the cold, so it does not freeze.
- **Materials:** austenitic stainless steel (CF8M / F316) or other alloys that stay tough at low temperature.
- **Cavity relief:** a vent hole in the ball or disc so trapped liquid cannot over-pressurise the body as it warms.

## Testing to BS 6364

The valve is cooled in liquid nitrogen to −196 °C and tested with helium for seat and stem leakage. Ask for the cryogenic test report with every order.` },
  { title: 'Concentric vs Double vs Triple Offset Butterfly', category: 'Guide', cover: '/assets/img/butterfly.webp', date: '2026-09-09',
    excerpt: 'How the offsets change sealing, torque and application.',
    body: `All butterfly valves turn a disc a quarter turn. The difference is where the shaft sits relative to the disc and seat.

- **Concentric (zero offset):** rubber-lined body; the disc always rubs the seat. Low cost — ideal for water and low pressure.
- **Double offset:** the shaft is moved behind the disc and to one side, so the disc lifts off the seat soon after opening. Less wear, higher pressure, PTFE or metal seats.
- **Triple offset:** adds a cone-shaped seat. The disc touches the seat only at the final closing moment. Metal-to-metal, zero leakage and suitable for high temperature, steam and hydrocarbons.

Pick the simplest design that meets your pressure, temperature and leakage needs.` },
  { title: 'New Duplex Basket Strainer Range Launched', category: 'Company News', cover: '/assets/img/strainer.webp', date: '2026-08-26',
    excerpt: 'Flanged PN16 duplex strainers for uninterrupted filtration.',
    body: `Flowcen Global has launched a new range of **duplex basket strainers**. Two baskets sit in one body with a changeover valve, so you can clean one basket while the other stays in service — no plant shutdown.

- Sizes 1" to 12"
- PN16 / Class 150 flanged ends
- Carbon steel and stainless steel bodies
- Perforated or mesh baskets to suit your filtration

Contact our team for a datasheet and quotation.` },
];

function seedPosts() {
  if (posts.count() && !force) return console.log('posts: already present, skipped');
  db.exec('DELETE FROM posts');
  for (const p of POSTS) posts.save({ ...p, slug: slugify(p.title), featured: !!p.featured, published: true, published_at: p.date });
  console.log(`posts: ${POSTS.length} added`);
}

function seedCountries() {
  if (countries.count() && !force) return console.log('countries: already present, skipped');
  db.exec('DELETE FROM countries');
  for (const [name, region, industries, cities, ports, standards] of COUNTRIES)
    countries.save({ slug: slugify(name), name, region, industries, cities, ports, standards, intro: '', enabled: true }, true);
  console.log(`countries: ${COUNTRIES.length} added`);
}

seedProducts();
seedPosts();
seedCountries();
