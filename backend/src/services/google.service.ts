import { OAuth2Client } from "google-auth-library";

export type GoogleProfile = {
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
};

function googleClientIds() {
  return [
    process.env.GOOGLE_WEB_CLIENT_ID,
    process.env.GOOGLE_ANDROID_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
  ].filter(Boolean) as string[];
}

function webClientConfig() {
  const clientId = process.env.GOOGLE_WEB_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_WEB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Falta GOOGLE_WEB_CLIENT_ID / GOOGLE_WEB_CLIENT_SECRET.");
  }
  return { clientId, clientSecret };
}

function profileFromPayload(payload: {
  email?: string | null;
  name?: string | null;
  picture?: string | null;
  email_verified?: boolean | string;
}): GoogleProfile {
  if (!payload.email) {
    throw new Error("Google no devolvió un correo.");
  }
  return {
    email: payload.email.toLowerCase(),
    name: payload.name?.trim() || payload.email.split("@")[0],
    picture: payload.picture || undefined,
    emailVerified: Boolean(payload.email_verified),
  };
}

function decodeJwtAud(idToken: string): string | undefined {
  try {
    const payload = idToken.split(".")[1];
    if (!payload) return undefined;
    const json = Buffer.from(payload, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as { aud?: string | string[] };
    if (Array.isArray(parsed.aud)) return parsed.aud.join(", ");
    return parsed.aud;
  } catch {
    return undefined;
  }
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const clients = googleClientIds();
  if (!clients.length) {
    throw new Error("Google OAuth no está configurado en el servidor.");
  }

  try {
    const client = new OAuth2Client(clients[0]);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clients,
    });
    return profileFromPayload(ticket.getPayload() ?? {});
  } catch (error) {
    const aud = decodeJwtAud(idToken);
    const base = error instanceof Error ? error.message : "Token de Google inválido.";
    throw new Error(
      aud
        ? `${base} (aud=${aud}; esperados=${clients.join("|")})`
        : base,
    );
  }
}

/**
 * Intercambia el authorization code del popup GIS (ux_mode=popup).
 * En ese flujo Google exige redirect_uri = "postmessage".
 */
export async function verifyGoogleAuthCode(code: string): Promise<GoogleProfile> {
  const { clientId, clientSecret } = webClientConfig();
  const client = new OAuth2Client(clientId, clientSecret, "postmessage");
  const { tokens } = await client.getToken(code);
  if (!tokens.id_token) {
    throw new Error("Google no devolvió id_token tras el código.");
  }
  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: googleClientIds().length ? googleClientIds() : clientId,
  });
  return profileFromPayload(ticket.getPayload() ?? {});
}
