import { OAuth2Client } from "google-auth-library";

const clients = [
  process.env.GOOGLE_WEB_CLIENT_ID,
  process.env.GOOGLE_ANDROID_CLIENT_ID,
  process.env.GOOGLE_IOS_CLIENT_ID,
].filter(Boolean) as string[];

export type GoogleProfile = {
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
};

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  if (!clients.length) {
    throw new Error("Google OAuth no está configurado.");
  }
  const client = new OAuth2Client(clients[0]);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: clients,
  });
  const payload = ticket.getPayload();
  if (!payload?.email) {
    throw new Error("Google no devolvió un correo.");
  }
  return {
    email: payload.email.toLowerCase(),
    name: payload.name?.trim() || payload.email.split("@")[0],
    picture: payload.picture,
    emailVerified: Boolean(payload.email_verified),
  };
}
