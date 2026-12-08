// Create an admin login or reset its password.
// Usage:  npm run create-admin -- <username>
// You will be asked for the password (it is not shown or saved in shell history).
const readline = require('readline');
const { db } = require('./db');
const { hashPassword, passwordProblem, destroyAllSessions } = require('./security');

const username = (process.argv[2] || '').trim().toLowerCase();
if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
  console.log('Usage: npm run create-admin -- <username>   (3–40 letters/numbers)');
  process.exit(1);
}

function ask(q) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = s => { if (s.includes(q)) process.stdout.write(s); else if (!/[\r\n]/.test(s)) process.stdout.write('*'); };
    rl.question(q, a => { rl.close(); process.stdout.write('\n'); resolve(a); });
  });
}

(async () => {
  const pw = process.env.ADMIN_PASSWORD || await ask('New password: ');
  const prob = passwordProblem(pw);
  if (prob) { console.log(prob); process.exit(1); }
  if (!process.env.ADMIN_PASSWORD && (await ask('Repeat password: ')) !== pw) { console.log('Passwords do not match.'); process.exit(1); }
  const hash = hashPassword(pw);
  const row = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
  if (row) {
    db.prepare('UPDATE admins SET pass_hash = ?, failed = 0, locked_until = 0 WHERE id = ?').run(hash, row.id);
    destroyAllSessions(row.id);
    console.log(`Password updated for "${username}".`);
  } else {
    db.prepare('INSERT INTO admins (username, pass_hash) VALUES (?, ?)').run(username, hash);
    console.log(`Admin "${username}" created.`);
  }
})();
