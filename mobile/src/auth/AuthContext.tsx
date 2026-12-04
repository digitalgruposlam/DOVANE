import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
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
      .then((next) => {
        if (alive) setSessionState(next);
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
        await writeSession(next);
        setSessionState(next);
      },
      signOut: async () => {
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
