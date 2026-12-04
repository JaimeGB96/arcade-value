"use client";

import { createContext, useContext, useState } from "react";

// Sesión falsa en memoria: se pierde al recargar.
export type User = { name: string };

type Session = {
  user: User | null; // null = sin sesión o invitado
  signIn: (user: User | null) => void;
  signOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const session: Session = {
    user,
    signIn: setUser,
    signOut: () => setUser(null),
  };

  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession debe usarse dentro de SessionProvider");
  }
  return session;
}
