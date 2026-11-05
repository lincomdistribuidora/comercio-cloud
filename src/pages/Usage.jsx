import { FirebaseUsage } from "../components/FirebaseUsage";
import { isFirebase } from "../infrastructure/firebase";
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
/** Mostra contadores instrumentados, nunca apresenta estimativa como fatura real. */
export function Usage({ data: d, platform, loadPlatform, user, tenantId }) {
  const { t } = useTranslation();
  const [rate, setRate] = useState(0);
  if (isFirebase)
    return (
      <FirebaseUsage
        tenantId={tenantId}
        user={user}
        platform={platform}
        loadPlatform={loadPlatform}
      />
    );
  return (
    <div className="space-y-6">
      <Card title={t("usage.title")}>
        <p className="text-sm text-slate-500 dark:text-slate-300">
          {t("usage.disclaimer")}
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-300">
              {t("usage.commands")}
            </p>
            <b className="text-3xl">{d.usage.commands || 0}</b>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-300">
              {t("usage.writes")}
            </p>
            <b className="text-3xl">{d.usage.writes || 0}</b>
          </div>
          <Field
            label={t("usage.rate")}
            type="number"
            min="0"
            step="0.000001"
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
          />
        </div>
        <p className="mt-5 text-sm">
          {t("usage.estimate")}: {money((d.usage.writes || 0) * rate * 100)}
        </p>
      </Card>
      {user?.platformAdmin && (
        <Card title={t("usage.platform")}>
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
            {t("usage.adminHint")}
          </p>
          <Button secondary onClick={loadPlatform}>
            {t("usage.load")}
          </Button>
          {platform && (
            <Table
              headers={[
                t("settings.name"),
                t("usage.commands"),
                t("usage.writes"),
              ]}
              empty={!platform.length}
            >
              {platform.map((p) => (
                <tr key={p.id}>
                  <Cell>{p.name}</Cell>
                  <Cell>{p.commands || 0}</Cell>
                  <Cell>{p.writes || 0}</Cell>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
