import "./../src/config/firebase.js";
import { auth } from "../src/config/firebase.js";

const ALLOWED_ROLES = ["user", "agent", "admin"];
const [uid, role] = process.argv.slice(2);

if (!uid || !ALLOWED_ROLES.includes(role)) {
    console.error(
        `Uso: npm run set-role -- <uid> <${ALLOWED_ROLES.join("|")}>`,
    );
    process.exit(1);
}

await auth.setCustomUserClaims(uid, { role });
console.log(`Role "${role}" atribuída ao usuário ${uid}.`);
