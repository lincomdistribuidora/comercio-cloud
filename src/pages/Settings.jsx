import { CompanyLogoSettings } from "../components/CompanyLogo";
import { isFirebase } from "../infrastructure/firebase";
import { LOGIN_METHODS } from "../domain/access.js";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import {
  can,
  PERMISSIONS,
  rolePermissions,
  cents,
  forecast,
} from "../domain/policy";
import { money, form, Badge, Packaging } from "./shared";
/** Configurações iniciais: plano Free é informativo, plano não é editável pelo cliente. */
export function Settings({ data: d, member, run, busy, tenantId }) {
  const { t } = useTranslation();
  const [methods, setMethods] = useState(
    d.settings.loginMethods || ["email", "phone", "username"],
  );
  if (member.role !== "owner") return <Card>{t("denied")}</Card>;
  const s = d.settings;
  return (
    <div className="space-y-6">
      <CompanyLogoSettings
        tenantId={tenantId}
        settings={d.settings}
        run={run}
        busy={busy}
      />
      <Card title={t("settings.title")}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await run("settings", {
              ...form(e),
              ...(!isFirebase ? { loginMethods: methods } : {}),
            });
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Field
            name="name"
            label={t("settings.name")}
            defaultValue={s.name}
            required
          />
          <Field
            name="backgroundColor"
            label={t("upgrade.background")}
            type="color"
            defaultValue={s.backgroundColor || "#f3f6f5"}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="clearBackground" className="w-auto" />
            {t("upgrade.defaultBackground")}
          </label>
          <Field
            name="accountSlug"
            label={t("upgrade.accountSlug")}
            defaultValue={d.subscription?.storeAccess?.accountSlug}
            pattern="[a-z0-9-]+"
          />
          <Field
            name="storeSlug"
            label={t("upgrade.storeSlug")}
            defaultValue={d.subscription?.storeAccess?.storeSlug}
            pattern="[a-z0-9-]+"
          />
          <p className="text-sm sm:col-span-2">
            {t("upgrade.employeeLink")}:{" "}
            <a
              className="text-brand underline break-all"
              href={d.subscription?.storeAccess?.path}
            >
              {globalThis.location?.origin || ""}
              {d.subscription?.storeAccess?.path}
            </a>
          </p>
          <Field label={t("settings.sector")}>
            <select name="sector" defaultValue={s.sector}>
              <option value="distributor">{t("settings.distributor")}</option>
              <option value="snack">{t("settings.snack")}</option>
              <option value="other">{t("settings.other")}</option>
            </select>
          </Field>
          <Field
            name="location"
            label={t("settings.location")}
            defaultValue={s.location}
          />
          <Field
            name="website"
            label={t("settings.website")}
            defaultValue={s.website}
            type="url"
          />
          <Field label={t("settings.policy")}>
            <select name="salePolicy" defaultValue={s.salePolicy}>
              <option value="automatic">{t("settings.automatic")}</option>
              <option value="approval">{t("settings.approval")}</option>
            </select>
          </Field>
          <Field label={t("settings.currency")}>
            <select name="currency" defaultValue={s.currency}>
              <option>BRL</option>
              <option>USD</option>
              <option>EUR</option>
            </select>
          </Field>
          <p className="text-xs text-amber-700 dark:text-amber-300 sm:col-span-2">
            {t("settings.currencyHint")}
          </p>
          {!isFirebase && (
            <fieldset className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:col-span-2">
              <legend className="px-2 font-medium">
                {t("localAuth.allowed")}
              </legend>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {t("localAuth.policyHint")}
              </p>
              <div className="flex flex-wrap gap-5">
                {LOGIN_METHODS.map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm">
                    <input
                      className="w-auto"
                      type="checkbox"
                      checked={methods.includes(m)}
                      onChange={(e) =>
                        setMethods(
                          e.target.checked
                            ? [...methods, m]
                            : methods.filter((x) => x !== m),
                        )
                      }
                    />
                    {t("loginMethods." + m)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Button disabled={busy}>{t("save")}</Button>
        </form>
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        {["free", "basic", "premium"].map((p) => (
          <Card key={p}>
            <h3 className="text-lg font-semibold">{t("plans." + p)}</h3>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-300">
              {t(p === "free" ? "plans.current" : "plans.future")}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
