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
export function Settings({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  if (member.role !== "owner") return <Card>{t("denied")}</Card>;
  const s = d.settings;
  return (
    <div className="space-y-6">
      <Card title={t("settings.title")}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await run("settings", form(e));
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Field
            name="name"
            label={t("settings.name")}
            defaultValue={s.name}
            required
          />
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
