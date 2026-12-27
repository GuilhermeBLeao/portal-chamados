import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();

const projectId = process.env.FIREBASE_PROJECT_ID;
const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const usingEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST,
);

function buildAppOptions() {
    if (credentialPath) {
        const resolved = path.resolve(process.cwd(), credentialPath);
        if (!fs.existsSync(resolved)) {
            throw new Error(
                `Credencial Firebase não encontrada em: ${resolved}`,
            );
        }
        const serviceAccount = JSON.parse(fs.readFileSync(resolved, "utf8"));
        return {
            credential: cert(serviceAccount),
            projectId: projectId || serviceAccount.project_id,
        };
    }

    if (usingEmulator) {
        return {
            projectId: projectId || "demo-portal-chamados",
        };
    }

    throw new Error(
        "Configure GOOGLE_APPLICATION_CREDENTIALS ou variáveis de emulador do Firebase no .env",
    );
}

const app = getApps().length ? getApps()[0] : initializeApp(buildAppOptions());

export const db = getFirestore(app);
export const auth = getAuth(app);
