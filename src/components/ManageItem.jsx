import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui";
/** Confirma exclusão/arquivamento no próprio registro; somente o dono vê esta ação. */
export function ManageItem({ item, collection, member, run, busy }) {
  const { t } = useTranslation(),
    [confirm, setConfirm] = useState(false);
  if (member.role !== "owner") return null;
  if (item.archived)
    return (
      <Button
        secondary
        disabled={busy}
        onClick={() => run("unarchiveItem", { id: item.id, collection })}
      >
        {t("management.reactivate")}
      </Button>
    );
  if (confirm)
    return (
      <div className="max-w-72 whitespace-normal space-y-3">
        <p className="text-xs">{t("management.hint")}</p>
        <div className="flex gap-2">
          <Button secondary disabled={busy} onClick={() => setConfirm(false)}>
            {t("cancel")}
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (await run("deleteItem", { id: item.id, collection }))
                setConfirm(false);
            }}
          >
            {t("management.confirm")}
          </Button>
        </div>
      </div>
    );
  return (
    <Button secondary onClick={() => setConfirm(true)}>
      {t("management.delete")}
    </Button>
  );
}
