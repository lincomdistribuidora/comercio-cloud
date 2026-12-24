import { createContext, useContext } from "react";
import { productFieldCompletion } from "../domain/productCompletion.js";
import { Barcode, Box, Boxes, FileText, Image, Layers3, ListFilter, Package, Palette, Percent, ReceiptText, Ruler, Search, Tag, Type, Wallet, ClipboardList, Hash, DollarSign, Shapes } from "lucide-react";
import { Field } from "./ui";

const productFieldIcons = {
  name: Type, sku: Hash, category: Shapes, variant: Ruler, productFamily: Tag,
  productIcon: Palette, productColor: Palette, description: FileText,
  invoiceName: ReceiptText, namingMode: ListFilter, barcode: Barcode,
  unit: Ruler, packName: Package, packSize: Boxes, cost: Wallet,
  minStock: ClipboardList, price: DollarSign, productSearch: Search,
  productImageSearch: Search, customIconLabel: Type,
  inventoryCount: Boxes, inventoryReason: ClipboardList,
};

export function ProductFieldLabel({ icon: Icon, children }) {
  return Icon ? (
    <span className="inline-flex items-center gap-2">
      <Icon size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-cyan-700 dark:text-cyan-300" />
      <span>{children}</span>
    </span>
  ) : children;
}

export const ProductCompletionContext = createContext(null);
export function ProductField({ label, name, icon, completion, stockTone, ...props }) {
  const context = useContext(ProductCompletionContext);
  const status = completion ?? (context ? productFieldCompletion(name, context[name]) : "");

  const Icon = icon || productFieldIcons[name] || (name?.startsWith("iconLabel-") ? Type : null);
  const decoratedLabel = <ProductFieldLabel icon={Icon}>{label}</ProductFieldLabel>;
  if (!status && stockTone === undefined && completion === undefined && !(context && Object.hasOwn(context, name))) return <Field {...props} name={name} label={decoratedLabel}/>;
  return <div data-product-completion={status || undefined} data-stock-tone={stockTone || undefined}>
    <Field {...props} name={name} label={decoratedLabel} />
    {status && <span className="product-completion-hint text-xs font-medium">{status === "required" ? "Obrigatório · pendente" : "Opcional · não informado"}</span>}
  </div>;
}

export const productFieldSymbols = { Box, Image, Layers3, Percent, Tag, Type, FileText, Palette };
