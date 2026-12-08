import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mobileRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const env = {
  ...process.env,
  CI: "1",
  EXPO_WEB_BASE_PATH: "/app",
  EXPO_PUBLIC_API_URL: "https://dovane.onrender.com",
  EXPO_PUBLIC_APP_SCHEME: "dovane",
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
    "954850594280-dn99ho6l419imt31ncmju0ktkjbd6iug.apps.googleusercontent.com",
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:
    "954850594280-8lssvmrrv7rmk2mvfl209ihce9fmt22f.apps.googleusercontent.com",
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:
    "954850594280-n4v4vfog71ks169fis69vfsr5ltpmp2i.apps.googleusercontent.com",
};

const child = spawn("npx expo export --platform web --output-dir ../web/app", {
  cwd: mobileRoot,
  env,
  stdio: "inherit",
  shell: true,
});

child.on("exit", (code) => {
  if (code) process.exit(code);
  const indexPath = path.resolve(mobileRoot, "../web/app/index.html");
  const html = readFileSync(indexPath, "utf8")
    .replace(
      'content="width=device-width, initial-scale=1, shrink-to-fit=no"',
      'content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"',
    )
    .replace(
      "<title>DOVANE</title>",
      `<title>DOVANE</title>
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <meta name="description" content="DOVANE en el navegador: armario, outfits y VANE." />`,
    );
  writeFileSync(indexPath, html);
  process.exit(0);
});
