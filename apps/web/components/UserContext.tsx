"use client";

import { createContext, useContext } from "react";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization_id: string | null;
};

const Ctx = createContext<CurrentUser | null>(null);

export function UserProvider({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

export function useUser(): CurrentUser {
  const user = useContext(Ctx);
  if (!user) throw new Error("useUser doit être utilisé dans un UserProvider");
  return user;
}
