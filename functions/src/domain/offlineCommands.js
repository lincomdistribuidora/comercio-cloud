// Comandos transacionais que podem ser reenviados com o mesmo identificador.
export const OFFLINE_COMMANDS = new Set([
  "archiveEstablishment", "product", "productImage", "companyLogo", "settings", "stockPolicy", "websiteSettings", "barbershopSettings", "productIcons", "productCategories", "movement", "inventoryCount", "stockReceipt",
  "sale", "saleCancel", "approve", "customer", "customerSaleAccess", "supplier", "customerStage", "customerInteraction",
  "financeSupplier", "entry", "settle", "menuSave", "menuDelete",
  "deleteItem", "unarchiveItem", "property", "propertyAttachment", "propertyScene",
  "propertyTour", "propertyRoom", "propertyNews", "employeeVoucher", "employeeVoucherPayment",
  "serviceVisit", "appointmentCreate", "appointmentCancel", "loyaltyVisit", "loyaltyRedeem",
]);

export function validCommandId(value) {
  return typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
}

