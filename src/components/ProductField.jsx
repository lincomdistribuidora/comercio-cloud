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

export function ProductField({ label, name, icon, ...props }) {
  const Icon = icon || productFieldIcons[name] || (name?.startsWith("iconLabel-") ? Type : null);
  const decoratedLabel = <ProductFieldLabel icon={Icon}>{label}</ProductFieldLabel>;
  return <Field {...props} name={name} label={decoratedLabel} />;
}

export const productFieldSymbols = { Box, Image, Layers3, Percent, Tag, Type, FileText, Palette };
