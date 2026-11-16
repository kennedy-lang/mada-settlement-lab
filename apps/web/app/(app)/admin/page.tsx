"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/AppProviders";
import { useUser } from "@/components/UserContext";
import { Alert, Field, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { AdminUser, Org } from "@/lib/types";

const ROLES = ["declarant", "analyste", "auditeur", "admin"];
const JSON_HEADERS = { "Content-Type": "application/json" };

export default function AdminPage() {
  const user = useUser();
  const { t, tOpt, lang } = useI18n();
  const isAdmin = user.role === "admin";
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [orgCode, setOrgCode] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("declarant");
  const [orgId, setOrgId] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const [o, u] = await Promise.all([api<Org[]>("organizations"), api<AdminUser[]>("admin/users")]);
        if (!cancelled) {
          setOrgs(o);
          setUsers(u);
          setLoadError(null);
        }
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof ApiError ? e.message : "");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloadKey]);

  function failure(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 409) return t("adm.conflict");
      if (err.status === 422) return t("adm.invalid");
    }
    return t("adm.createFailed");
  }

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setFormError(null);
    try {
      await api("admin/organizations", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ code: orgCode.trim().toUpperCase(), name: orgName.trim() }),
      });
      setOrgCode("");
      setOrgName("");
      setMessage(t("adm.orgCreated"));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(failure(err));
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setFormError(null);
    try {
      await api("admin/users", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          role,
          organization_id: orgId || null,
        }),
      });
      setEmail("");
      setFullName("");
      setPassword("");
      setOrgId("");
      setMessage(t("adm.userCreated"));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(failure(err));
    }
  }

  if (!isAdmin) return <Alert kind="error">{t("adm.onlyAdmin")}</Alert>;

  const orgLabel = (id: string | null) => (id ? (orgs.find((o) => o.id === id)?.code ?? id.slice(0, 8)) : "-");

  return (
    <div className="space-y-6">
      <PageHeader title={t("adm.title")} />

      {message && <Alert kind="success">{message}</Alert>}
      {formError && <Alert kind="error">{formError}</Alert>}
      {loadError !== null && <Alert kind="error">{loadError || t("err.load")}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={createOrg} className="card space-y-4 p-5">
          <h2 className="text-base font-semibold">{t("adm.newOrg")}</h2>
          <Field label={t("adm.orgCode")}>
            <input value={orgCode} onChange={(e) => setOrgCode(e.target.value)} required minLength={2} maxLength={32} className="field" />
          </Field>
          <Field label={t("adm.orgName")}>
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} required minLength={2} maxLength={200} className="field" />
          </Field>
          <button type="submit" className="btn btn-primary">
            {t("common.create")}
          </button>
        </form>

        <form onSubmit={createUser} className="card space-y-4 p-5">
          <h2 className="text-base font-semibold">{t("adm.newUser")}</h2>
          <Field label={t("adm.email")}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" className="field" />
          </Field>
          <Field label={t("adm.fullName")}>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} className="field" />
          </Field>
          <Field label={t("adm.password")}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              className="field"
            />
          </Field>
          <Field label={t("adm.role")}>
            <select value={role} onChange={(e) => setRole(e.target.value)} className="field">
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {tOpt(`role.${r}`) ?? r}
                </option>
              ))}
            </select>
          </Field>
          <Field label={role === "declarant" ? t("adm.orgRequired") : t("adm.orgOptional")}>
            <select value={orgId} onChange={(e) => setOrgId(e.target.value)} required={role === "declarant"} className="field">
              <option value="">{t("adm.noOrg")}</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} - {o.name}
                </option>
              ))}
            </select>
          </Field>
          <button type="submit" className="btn btn-primary">
            {t("common.create")}
          </button>
        </form>
      </div>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 text-base font-semibold">{t("adm.orgs", { n: orgs.length })}</h2>
        <ul className="divide-y divide-line text-sm">
          {orgs.map((o) => (
            <li key={o.id} className="px-4 py-2">
              <span className="font-mono text-xs">{o.code}</span> - {o.name}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 text-base font-semibold">{t("adm.users", { n: users.length })}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="bg-soft">
              <tr>
                <th className="th">{t("adm.col.email")}</th>
                <th className="th">{t("adm.col.role")}</th>
                <th className="th">{t("adm.col.org")}</th>
                <th className="th">{t("adm.col.active")}</th>
                <th className="th">{t("adm.col.created")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="td break-all">{u.email}</td>
                  <td className="td">{tOpt(`role.${u.role}`) ?? u.role}</td>
                  <td className="td">{orgLabel(u.organization_id)}</td>
                  <td className="td">{u.active ? t("common.yes") : t("common.no")}</td>
                  <td className="td whitespace-nowrap text-muted">{fmtDate(u.created_at, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
