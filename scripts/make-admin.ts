// Give (or take away) admin rights from the command line:
//   npm run make-admin -- <username>
//   npm run make-admin -- <username> --remove
import { getDb } from "../lib/server/db.ts";

const username = process.argv[2];
const remove = process.argv.includes("--remove");
if (!username || username.startsWith("--")) {
  console.log("Usage: npm run make-admin -- <username> [--remove]");
  process.exit(1);
}
const info = getDb().prepare("UPDATE users SET is_admin = ? WHERE username = ?").run(remove ? 0 : 1, username);
if (info.changes === 0) {
  console.log(`No user named "${username}". Sign up on the site first.`);
  process.exit(1);
}
console.log(remove ? `${username} is no longer an admin.` : `${username} is now an admin. Open /admin after signing in.`);
