import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { getUserProfile } from "./api";
import { clearUserCaches } from "./clearUserCaches";
import { clearSession, readSession, Session, writeSession } from "./session";

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  setSession: (session: Session) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    let alive = true;
    readSession()
      .then(async (next) => {
        if (!alive) return;
        if (!next?.email) {
          setSessionState(next);
          return;
        }
        try {
          const profile = await getUserProfile(next.email);
          const merged = {
            ...next,
            tokens:
              typeof profile.tokens === "number" && Number.isFinite(profile.tokens)
                ? Math.max(0, Math.round(profile.tokens))
                : next.tokens,
          };
          await writeSession(merged);
          if (alive) setSessionState(merged);
        } catch {
          if (alive) setSessionState(next);
        }
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      setSession: async (next) => {
        const prevEmail = session?.email?.trim().toLowerCase() || "";
        const nextEmail = next.email?.trim().toLowerCase() || "";
        if (prevEmail && nextEmail && prevEmail !== nextEmail) {
          await clearUserCaches();
        }
        if (!prevEmail && nextEmail) {
          await clearUserCaches();
        }
        await writeSession(next);
        setSessionState(next);
      },
      signOut: async () => {
        await clearUserCaches();
        await clearSession();
        setSessionState(null);
      },
    }),
    [ready, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth necesita AuthProvider");
  }
  return value;
}
