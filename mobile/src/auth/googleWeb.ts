const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";

type CredentialResponse = { credential?: string };

type GoogleId = {
  initialize: (config: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    auto_select?: boolean;
    ux_mode?: "popup";
    use_fedcm_for_prompt?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard";
      theme?: "outline" | "filled_black" | "filled_blue";
      size?: "large";
      text?: "continue_with";
      shape?: "pill";
      width?: number;
      locale?: string;
      logo_alignment?: "left";
    },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadGisScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Web solo funciona en el navegador."));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-dovane-gis="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("No se pudo cargar Google.")));
      if (window.google?.accounts?.id) resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.dataset.dovaneGis = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("No se pudo cargar Google."));
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/** Botón oficial de Google: devuelve el id_token que ya acepta la API. */
export async function mountGoogleSignInButton(
  parent: HTMLElement,
  onCredential: (idToken: string) => void,
) {
  if (!webClientId) {
    throw new Error("Falta EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.");
  }
  await loadGisScript();
  const googleId = window.google?.accounts?.id;
  if (!googleId) {
    throw new Error("Google Identity no está listo.");
  }

  parent.replaceChildren();
  googleId.initialize({
    client_id: webClientId,
    auto_select: false,
    ux_mode: "popup",
    use_fedcm_for_prompt: true,
    callback: (response) => {
      if (response.credential) onCredential(response.credential);
    },
  });

  const width = Math.max(240, Math.min(400, Math.round(parent.getBoundingClientRect().width || 320)));
  googleId.renderButton(parent, {
    type: "standard",
    theme: "filled_black",
    size: "large",
    text: "continue_with",
    shape: "pill",
    width,
    locale: "es",
    logo_alignment: "left",
  });
}
