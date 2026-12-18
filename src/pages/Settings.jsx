import { employeeLoginUrl } from "../domain/employeeAccess.js";
import { StockEntryReasonsSettings } from "../components/StockEntryReason";
import { stockEntryReasons, validateStockEntryReasons } from "../../functions/src/domain/stockReasons.js";
import { PaymentMethodsSettings, initialPaymentMethods } from "../components/PaymentMethodsSettings";
import { validatePaymentMethods } from "../../functions/src/domain/paymentPrices.js";
import { CollapsibleSection } from "../components/CollapsibleSection";
import { IndustrySetupFields } from "../components/IndustrySetupFields";
import { normalizeModulesForIndustries } from "../domain/industryCatalog";
import { CompanyLogoSettings } from "../components/CompanyLogo";
import { isFirebase } from "../infrastructure/firebase";
import { LOGIN_METHODS } from "../domain/access.js";
import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { useTranslation } from "react-i18next";
import { Button, Field, Card } from "../components/ui";
import {  form } from "./shared";
/** Configurações iniciais: plano Free é informativo, plano não é editável pelo cliente. */
export function Settings({ data: d, member, run, busy, tenantId }) {
  const { t } = useTranslation();
  const [methods, setMethods] = useState(
    d.settings.loginMethods || ["email", "phone", "username"],
  );
  const [industries, setIndustries] = useState(d.settings.sectors?.length ? d.settings.sectors : d.settings.sector === "distributor" ? ["distributor"] : d.settings.sector === "snack" ? ["snack_bar"] : ["independent_seller"]);
  const [modules, setModules] = useState(() => normalizeModulesForIndustries(d.settings.enabledModules, industries));
  const [paymentMethods, setPaymentMethods] = useState(() => initialPaymentMethods(d.settings));
  const [stockReasons, setStockReasons] = useState(() => stockEntryReasons(d.settings));
  const [stockReasonsChanged, setStockReasonsChanged] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentMethodsChanged, setPaymentMethodsChanged] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [allowNegativeStock, setAllowNegativeStock] = useState(
    d.settings.allowNegativeStock === true,
  );
  const [allowUninvoicedPurchases, setAllowUninvoicedPurchases] = useState(
    d.settings.allowUninvoicedPurchases !== false,
  );
  const [requireVoiceProfile, setRequireVoiceProfile] = useState(
    d.settings.requireVoiceProfile === true,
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
            try { validatePaymentMethods(paymentMethods); if (stockReasonsChanged) validateStockEntryReasons(stockReasons); setPaymentError(""); }
            catch (error) { setPaymentError(error.message); return; }
            await run("settings", {
              ...form(e),
              ...(paymentMethodsChanged ? { paymentMethods } : {}),
              ...(stockReasonsChanged ? { stockEntryReasons:validateStockEntryReasons(stockReasons) } : {}),
              ...(form(e).salePageSize ? { salePageSize:Number(form(e).salePageSize) } : {}),
              allowNegativeStock: modules.includes("stock") && allowNegativeStock,
              allowUninvoicedPurchases,
              requireVoiceProfile,
              tablesEnabled: form(e).tablesEnabled === "on",
              saleGroupPageSize: Number(form(e).saleGroupPageSize || 20),
              allowAnonymousCardPayments: form(e).allowAnonymousCardPayments === "on",
              sellerViewAllSales: form(e).sellerViewAllSales === "on",
              sellerEditAllSales: form(e).sellerEditAllSales === "on",
              sectors: industries,
              modules,
              ...(!isFirebase ? { loginMethods: methods } : {}),
            });
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <CollapsibleSection
            title="Dados e acesso da empresa"
            description="Nome da empresa e endereços personalizados. Aparência e acessibilidade ficam em uma página própria."
            defaultOpen
            className="sm:col-span-2"
          >
          <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="name"
            label={t("settings.name")}
            defaultValue={s.name}
            required
          />
          <Field
            name="accountSlug"
            label={t("upgrade.accountSlug")}
            defaultValue={d.subscription?.storeAccess?.accountSlug}
            pattern="(?:[a-z0-9]|-)+"
          />
          <Field
            name="storeSlug"
            label={t("upgrade.storeSlug")}
            defaultValue={d.subscription?.storeAccess?.storeSlug}
            pattern="(?:[a-z0-9]|-)+"
          />
          <p className="text-sm sm:col-span-2">
            {t("upgrade.employeeLink")}:{" "}
            <a
              className="text-brand underline break-all"
              href={employeeLoginUrl(d.subscription?.storeAccess?.path)}
            >
              {globalThis.location?.origin || ""}
              {employeeLoginUrl(d.subscription?.storeAccess?.path)}
            </a>
          </p>
          </div>
          </CollapsibleSection>
          <CollapsibleSection
            title="Segmentos e módulos"
            description="Escolha os segmentos atendidos e os recursos disponíveis para esta empresa."
            className="sm:col-span-2"
          >
            <IndustrySetupFields industries={industries} onIndustriesChange={setIndustries} modules={modules} onModulesChange={setModules} businessName={s.name} />
          </CollapsibleSection>
          <CollapsibleSection
            title="Operação e regras comerciais"
            description="Localização, endereço do site, vendas, estoque e moeda."
            className="sm:col-span-2"
          >
          <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="location"
            label={t("settings.location")}
            defaultValue={s.location}
          />
          <Field
            name="website"
            label={t("settings.website")}
            value={
              (globalThis.location?.origin || "") +
              (d.subscription?.storeAccess?.path || "").replace(
                /login$/,
                "home",
              )
            }
            readOnly
            type="url"
          />
          {modules.includes("sales") && <label className="flex items-center gap-2 sm:col-span-2">
            <input className="w-auto" name="tablesEnabled" type="checkbox" defaultChecked={s.tablesEnabled === true} />
            Habilitar mesas e comandas para esta empresa
          </label>}
          {modules.includes("sales") && <>
            <label className="flex items-center gap-2 sm:col-span-2"><input className="w-auto" name="allowAnonymousCardPayments" type="checkbox" defaultChecked={s.allowAnonymousCardPayments === true}/> Permitir vendas sem cliente identificado em débito ou crédito</label>
            <Field label="Grupos por carregamento no PDV" name="saleGroupPageSize" type="number" min="1" max="100" defaultValue={s.saleGroupPageSize || 20} required />
            <label className="flex items-center gap-2"><input className="w-auto" name="sellerViewAllSales" type="checkbox" defaultChecked={s.sellerViewAllSales === true}/> Vendedores podem consultar vendas de outros</label>
            <label className="flex items-center gap-2"><input className="w-auto" name="sellerEditAllSales" type="checkbox" defaultChecked={s.sellerEditAllSales === true}/> Vendedores podem editar vendas de outros (requer consulta)</label>
          </>}
          {modules.includes("sales") && <Field label="Produtos por página na venda" name="salePageSize" type="number"
            min="1" max="100" step="1" defaultValue={d.settings.salePageSize || 20} required />}
          {modules.includes("sales") && <div className="sm:col-span-2">
            <PaymentMethodsSettings value={paymentMethods} onChange={value => { setPaymentMethods(value); setPaymentMethodsChanged(true); }} />
            {paymentError && <p role="alert" className="text-sm text-red-600">{paymentError}</p>}
          </div>}
          {modules.includes("sales") && <Field label={t("settings.policy")}>
            <select name="salePolicy" defaultValue={s.salePolicy}>
              <option value="automatic">{t("settings.automatic")}</option>
              <option value="approval">{t("settings.approval")}</option>
            </select>
          </Field>}
          {modules.includes("stock") && <div className="sm:col-span-2">
            <CollapsibleSection title="Motivos de entrada de mercadoria" description="Gerencie as opções da lista usada no estoque.">
              <StockEntryReasonsSettings value={stockReasons} onChange={value => { setStockReasons(value); setStockReasonsChanged(true); }} />
            </CollapsibleSection>
          </div>}
          {paymentError && !modules.includes("sales") && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{paymentError}</p>}
          {modules.includes("stock") && <fieldset className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30 sm:col-span-2">
            <legend className="px-2 font-medium">Política de estoque</legend>
            <label className="flex items-start gap-3 text-sm font-medium">
              <input
                className="mt-0.5 h-4 w-4 shrink-0 rounded p-0"
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
              />
              Permitir registrar vendas mesmo quando o estoque disponível for insuficiente
            </label>
            <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
              Quando ativada, o sistema exibirá um alerta na venda e permitirá saldo negativo.
              A movimentação será registrada e o saldo negativo deverá ser conferido no inventário.
              Isso não emite nota fiscal nem substitui integração fiscal; valide separadamente a
              disponibilidade de emissão de NF-e/NFC-e.
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Desmarcada: o backend bloqueia a venda sem saldo suficiente, inclusive se alguém
              tentar ignorar a validação da tela.
            </p>
          </fieldset>}
          {modules.includes("stock") && <fieldset className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30 sm:col-span-2">
            <legend className="px-2 font-medium">Compras sem nota</legend>
            <label className="flex items-start gap-3 text-sm font-medium">
              <input className="mt-0.5 h-4 w-4 shrink-0 rounded p-0" type="checkbox" checked={allowUninvoicedPurchases} onChange={(e) => setAllowUninvoicedPurchases(e.target.checked)} />
              Permitir registrar mercadorias sem informar nota fiscal
            </label>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Ativada por padrão. Ao desativar, o sistema bloqueia esse tipo de compra para todos os usuários da empresa, inclusive quem tem acesso ao estoque.
            </p>
          </fieldset>}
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
          </div>
          </CollapsibleSection>
          <CollapsibleSection
            title="Reconhecimento de voz do Órbit"
            description="O controle começa desligado. Quando ligado, funcionários precisam cadastrar o próprio perfil antes de usar comandos pelo microfone."
            className="sm:col-span-2"
          >
            <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <legend className="px-2 font-medium">Exigência para funcionários</legend>
              <label className="flex items-start gap-3 text-sm font-medium">
                <input
                  className="mt-0.5 h-4 w-4 shrink-0 rounded p-0"
                  type="checkbox"
                  checked={requireVoiceProfile}
                  onChange={(event) => setRequireVoiceProfile(event.target.checked)}
                />
                Exigir cadastro individual do perfil de voz para usar o microfone do Órbit
              </label>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Desativado por padrão. Esta regra não bloqueia o acesso à conta nem as funções sem microfone. O proprietário pode cadastrar o próprio perfil voluntariamente.
              </p>
            </fieldset>
          </CollapsibleSection>
          {!isFirebase && (
            <CollapsibleSection
              title="Acesso e autenticação"
              description="Defina quais métodos de entrada são aceitos no ambiente local."
              className="sm:col-span-2"
            >
            <fieldset className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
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
            </CollapsibleSection>
          )}
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">As alterações são aplicadas após salvar as configurações.</p>
            <Button disabled={busy}>{t("save")}</Button>
          </div>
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
      {isFirebase && <Card title="Cancelamento do serviço Órbita">
        <p className="text-sm text-slate-600 dark:text-slate-300">Você pode cancelar a qualquer momento, sem multa ou cobrança de mensalidades futuras. O acesso permanece até o fim do período já pago, quando essa data estiver registrada. O uso e os custos operacionais já realizados continuam registrados para análise administrativa.</p>
        <Button type="button" secondary disabled={cancelBusy} onClick={async()=>{
          if(!globalThis.confirm("Deseja realmente cancelar o serviço Órbita deste estabelecimento? Não haverá novas renovações."))return;
          setCancelBusy(true);setCancelError("");setCancelMessage("");
          try{const {data}=await httpsCallable(firebase.functions,"billingAdministration")({action:"cancel",tenantId});setCancelMessage("Solicitação registrada. Situação: cancelado pelo cliente. Acesso até: "+(data.accessUntil?new Date(data.accessUntil).toLocaleDateString("pt-BR"):"data não registrada")+".");}
          catch(error){setCancelError(error.message||"Não foi possível cancelar agora.");}
          finally{setCancelBusy(false);}
        }}>{cancelBusy?"Registrando cancelamento…":"Cancelar serviço Órbita"}</Button>
        {cancelMessage&&<p role="status" className="mt-3 text-sm text-emerald-700">{cancelMessage}</p>}
        {cancelError&&<p role="alert" className="mt-3 text-sm text-red-600">{cancelError}</p>}
      </Card>}
    </div>
  );
}

