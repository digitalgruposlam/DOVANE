import { execFile } from "node:child_process";
import { resolve4 } from "node:dns/promises";
import { promisify } from "node:util";
import nodemailer from "nodemailer";

const execFileAsync = promisify(execFile);

async function resolveSmtpHost(hostname: string) {
  try {
    const addresses = await resolve4(hostname);
    if (addresses[0]) return addresses[0];
  } catch {
    // Node DNS a veces falla en Windows; PowerShell suele responder.
  }

  const { stdout } = await execFileAsync("powershell.exe", [
    "-NoProfile",
    "-Command",
    `(Resolve-DnsName -Name '${hostname}' -Type A | Select-Object -First 1 -ExpandProperty IPAddress)`,
  ]);
  const ip = stdout.trim();
  if (!ip) {
    throw new Error(`No se pudo resolver ${hostname}`);
  }
  return ip;
}

export async function sendVerificationCode(input: {
  email: string;
  name: string;
  code: string;
  purpose?: "signup" | "delete" | "email-change";
}) {
  const hostName = process.env.CORREO_HOST ?? "smtp.gmail.com";
  const port = Number(process.env.CORREO_PUERTO ?? 587);
  const user = process.env.CORREO_USUARIO;
  const pass = process.env.CORREO_CLAVE?.replace(/\s+/g, "");
  const from = process.env.CORREO_DESDE ?? user;

  if (!user || !pass || !from) {
    throw new Error("Falta la configuración del correo.");
  }

  let host: string;
  try {
    host = await resolveSmtpHost(hostName);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "sin detalle";
    console.error("DNS correo:", detail);
    throw new Error("No se pudo enviar el código. Inténtalo otra vez.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: false,
    requireTLS: true,
    auth: { user, pass },
    tls: { servername: hostName },
    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 20000,
    name: hostName,
  });

  const purpose = input.purpose ?? "signup";
  const action =
    purpose === "delete"
      ? "borrar tu cuenta de DOVANE"
      : purpose === "email-change"
        ? "cambiar tu correo en DOVANE"
        : "crear la cuenta";

  try {
    await transporter.sendMail({
      from: `DOVANE <${from}>`,
      to: input.email,
      subject: "Tu código de DOVANE",
      text: `Hola ${input.name},\n\nTu código para ${action} es ${input.code}.\n\nCaduca en 15 minutos. Si no fuiste tú, ignora este correo.`,
      html: `<p>Hola ${input.name},</p><p>Tu código para ${action} es <strong style="font-size:22px;letter-spacing:4px">${input.code}</strong>.</p><p>Caduca en 15 minutos. Si no fuiste tú, ignora este correo.</p>`,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "sin detalle";
    console.error("Correo SMTP:", detail);
    throw new Error("No se pudo enviar el código. Inténtalo otra vez.");
  }
}
