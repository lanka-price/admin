import fs from "fs";
import path from "path";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { getRemoteConfig } from "firebase-admin/remote-config";

type ServiceAccountJson = {
  project_id: string;
  client_email: string;
  private_key: string;
};

/**
 * Admin Firebase app for FCM + Remote Config.
 * Prefer FIREBASE_SERVICE_ACCOUNT_PATH (JSON file on disk), or FIREBASE_SERVICE_ACCOUNT_JSON.
 * Media files stay in Supabase Storage — do not use Firebase Storage.
 */
function loadServiceAccount(): ServiceAccountJson {
  const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (filePath) {
    const resolved = path.isAbsolute(filePath)
      ? filePath
      : path.resolve(process.cwd(), filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Firebase service account file not found: ${resolved}`);
    }
    return JSON.parse(fs.readFileSync(resolved, "utf8")) as ServiceAccountJson;
  }

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error(
      "Set FIREBASE_SERVICE_ACCOUNT_PATH (preferred) or FIREBASE_SERVICE_ACCOUNT_JSON in admin/.env.local."
    );
  }
  return JSON.parse(raw) as ServiceAccountJson;
}

function getAdminApp(): App {
  if (getApps().length) return getApps()[0]!;
  const sa = loadServiceAccount();
  return initializeApp({
    credential: cert({
      projectId: sa.project_id,
      clientEmail: sa.client_email,
      privateKey: sa.private_key.replace(/\\n/g, "\n"),
    }),
    projectId: sa.project_id || "lanka-price",
  });
}

export function messaging() {
  return getMessaging(getAdminApp());
}

export function remoteConfig() {
  return getRemoteConfig(getAdminApp());
}

export const APP_PACKAGE = "com.lankalk.price";
