import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card, Field } from "./ui";
import { customerAttachmentStore } from "../infrastructure/customerAttachmentStore";
import { buildWhatsAppUrl, FIRST_CONTACT_TEMPLATE } from "../domain/customerRelationship";

const STAGES = ["new", "contacted", "qualified", "visit_scheduled", "proposal", "converted", "inactive"];
const CHANNELS = ["whatsapp", "phone", "in_person", "email", "note"];
const DOCUMENT_CATEGORIES = ["contract", "identity", "property", "other"];

export function BrokerCustomerWorkspace({ customer, tenantId, run, busy, member }) {
  const { t } = useTranslation();
  const [channel, setChannel] = useState("whatsapp");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState([]);
  const [documentCategory, setDocumentCategory] = useState("other");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reminderDate, setReminderDate] = useState(customer.followUp?.due || "");
  const [reminderNote, setReminderNote] = useState(customer.followUp?.note || "");
  const [reminderSaving, setReminderSaving] = useState(false);
  const interactions = [...(customer.interactions || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const firstWhatsAppLogged = interactions.some((item) => item.channel === "whatsapp");
  const firstMessageUrl = customer.stage === "new" && !firstWhatsAppLogged
    ? buildWhatsAppUrl(customer.phone, FIRST_CONTACT_TEMPLATE({ name: customer.name }))
    : "";
  const conversationUrl = firstWhatsAppLogged ? buildWhatsAppUrl(customer.phone, "") : "";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const followUpOverdue = customer.followUp?.due && customer.followUp.due < today;

  async function saveInteraction(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (saving || busy) return;
    setSaving(true);
    setError("");
    const uploaded = [];
    try {
      for (const file of files) uploaded.push(await customerAttachmentStore.upload(tenantId, file));
      const result = await run("customerInteraction", {
        customerId: customer.id,
        interactionId: crypto.randomUUID(),
        channel,
        text: note.trim(),
        attachments: uploaded.map(({ id, name, size, type }) => ({ id, name, size, type, category: documentCategory })),
      });
      if (result) {
        setNote("");
        setFiles([]);
        setReminderDate("");
        setReminderNote("");
        formElement.reset();
      } else {
        await Promise.all(uploaded.map((file) => customerAttachmentStore.remove(tenantId, file.id).catch(() => {})));
      }
    } catch (cause) {
      await Promise.all(uploaded.map((file) => customerAttachmentStore.remove(tenantId, file.id).catch(() => {})));
      setError(cause.message || t("brokerCustomers.uploadError"));
    } finally {
      setSaving(false);
    }
  }

  async function saveReminder(event) {
    event.preventDefault();
    if (reminderSaving || busy) return;
    setReminderSaving(true);
    setError("");
    try {
      await run("customerReminder", {
        customerId: customer.id,
        due: reminderDate,
        note: reminderNote.trim(),
      });
    } catch (cause) {
      setError(cause.message || t("brokerCustomers.reminderError"));
    } finally {
      setReminderSaving(false);
    }
  }

  async function clearReminder() {
    if (reminderSaving || busy) return;
    setReminderSaving(true);
    setError("");
    try {
      await run("customerReminder", { customerId: customer.id, clear: true });
      setReminderDate("");
      setReminderNote("");
    } catch (cause) {
      setError(cause.message || t("brokerCustomers.reminderError"));
    } finally {
      setReminderSaving(false);
    }
  }

  async function download(file) {
    try {
      const blob = await customerAttachmentStore.download(tenantId, file.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause.message || t("files.missing"));
    }
  }

  return (
    <div className="space-y-5 text-base [&_button]:min-h-11 [&_button]:text-base [&_select]:min-h-11 [&_select]:text-base">
      <Card title={t("brokerCustomers.title")}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">{customer.name}</h2>
            <p className="mt-1 text-sm text-slate-500">{customer.phone || "Telefone não cadastrado"}</p>
            {customer.email && <p className="text-sm text-slate-500">{customer.email}</p>}
          </div>
          {(firstMessageUrl || conversationUrl) && (
            <div className="space-y-2">
              <Button type="button" onClick={() => window.open(conversationUrl || firstMessageUrl, "_blank", "noopener,noreferrer")}>
                {conversationUrl ? t("brokerCustomers.openWhatsApp") : t("brokerCustomers.firstMessage")}
              </Button>
              {firstMessageUrl && <p className="max-w-xs text-xs text-slate-500">{t("brokerCustomers.whatsappHint")}</p>}
            </div>
          )}
        </div>
        <div className="mt-5 max-w-md">
          <Field label={t("brokerCustomers.stage")}>
            <select
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700"
              value={customer.stage || "new"}
              disabled={busy}
              onChange={(event) => run("customerStage", { customerId: customer.id, stage: event.target.value })}
            >
              {STAGES.map((stage) => <option key={stage} value={stage}>{t("brokerCustomers.stages." + stage)}</option>)}
            </select>
          </Field>
        </div>
        {customer.stage === "converted" && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t("brokerCustomers.convertedHint")}</p>}
        {customer.stage === "inactive" && <p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">{t("brokerCustomers.inactiveHint")}</p>}
      </Card>

      <Card title={t("brokerCustomers.reminderTitle")}>
        {customer.followUp?.due && (
          <p className={"mb-3 rounded-xl p-3 text-sm " + (followUpOverdue ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700")}>
            {followUpOverdue ? t("brokerCustomers.reminderOverdue") : t("brokerCustomers.reminderScheduled")} {new Date(customer.followUp.due + "T12:00:00").toLocaleDateString("pt-BR")}
            {customer.followUp.note ? " — " + customer.followUp.note : ""}
          </p>
        )}
        <form onSubmit={saveReminder} className="grid gap-3 sm:grid-cols-2">
          <Field label={t("brokerCustomers.reminderDate")}>
            <input className="min-h-11 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" type="date" required value={reminderDate} onChange={(event) => setReminderDate(event.target.value)} />
          </Field>
          <Field label={t("brokerCustomers.reminderNote")}>
            <input className="min-h-11 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" maxLength={240} value={reminderNote} onChange={(event) => setReminderNote(event.target.value)} placeholder={t("brokerCustomers.reminderPlaceholder")} />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button disabled={reminderSaving || busy || !reminderDate}>{reminderSaving ? t("brokerCustomers.saving") : t("brokerCustomers.saveReminder")}</Button>
            {customer.followUp?.due && <Button type="button" secondary disabled={reminderSaving || busy} onClick={clearReminder}>{t("brokerCustomers.clearReminder")}</Button>}
          </div>
        </form>
      </Card>

      <Card title={t("brokerCustomers.addInteraction")}>
        <form onSubmit={saveInteraction} className="space-y-4">
          <Field label={t("brokerCustomers.channel")}>
            <select className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" value={channel} onChange={(event) => setChannel(event.target.value)}>
              {CHANNELS.map((item) => <option key={item} value={item}>{t("brokerCustomers.channels." + item)}</option>)}
            </select>
          </Field>
          <Field label={t("brokerCustomers.note")}>
            <textarea className="min-h-28 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" maxLength={3000} value={note} onChange={(event) => setNote(event.target.value)} placeholder={t("brokerCustomers.notePlaceholder")} />
          </Field>
          <Field label={t("brokerCustomers.documentCategory")}>
            <select className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" value={documentCategory} onChange={(event) => setDocumentCategory(event.target.value)}>
              {DOCUMENT_CATEGORIES.map((item) => <option key={item} value={item}>{t("brokerCustomers.documentCategories." + item)}</option>)}
            </select>
          </Field>
          <Field label={t("brokerCustomers.attachments")}>
            <input className="block w-full text-sm" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.doc,.docx,.xls,.xlsx" onChange={(event) => setFiles([...event.target.files])} />
          </Field>
          {files.length > 0 && <p className="text-xs text-slate-500">{files.map((file) => file.name).join(" · ")}</p>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button disabled={saving || busy || (!note.trim() && files.length === 0)}>{saving ? t("brokerCustomers.saving") : t("brokerCustomers.saveInteraction")}</Button>
        </form>
      </Card>

      <Card title={t("brokerCustomers.history")}>
        {interactions.length === 0 ? (
          <p className="text-sm text-slate-500">{t("brokerCustomers.noHistory")}</p>
        ) : (
          <ol className="space-y-4">
            {interactions.map((item) => (
              <li key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>{t("brokerCustomers.channels." + item.channel)}</b>
                  <time className="text-xs text-slate-500">{new Date(item.date).toLocaleString("pt-BR")}</time>
                </div>
                {item.text && <p className="mt-2 whitespace-pre-wrap text-sm">{item.text}</p>}
                <p className="mt-2 text-xs text-slate-500">{item.actorName || "Equipe"}</p>
                {item.attachments?.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {item.attachments.map((file) => (
                      <li key={file.id}>
                        <button type="button" className="text-sm font-medium text-brand underline" onClick={() => download(file)}>
                          {t("brokerCustomers.documentCategories." + (file.category || "other"))}: {file.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
