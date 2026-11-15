import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import NavBar from "@/components/NavBar";
import { UserProvider, type CurrentUser } from "@/components/UserContext";
import { API_URL, COOKIE_NAME } from "@/lib/server";

export const dynamic = "force-dynamic";

async function loadUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    return res.ok ? ((await res.json()) as CurrentUser) : null;
  } catch {
    return null;
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await loadUser();
  if (!user) redirect("/login");
  return (
    <UserProvider user={user}>
      <NavBar />
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </UserProvider>
  );
}
