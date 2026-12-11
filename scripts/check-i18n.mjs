import fs from "node:fs";
import path from "node:path";

const files = [
  "src/pages/PartnerLanding.jsx",
  "src/pages/Auth.jsx",
  "src/components/ReferralNotice.jsx",
  "src/pages/PartnerPortal.jsx",
  "src/pages/PublicSite.jsx",
  "src/pages/CommercialPlans.jsx",
  "src/pages/PublicPartnerCatalog.jsx",
];
const locales = ["pt-BR", "en", "ja"];
const dictionaries = Object.fromEntries(
  locales.map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join("src/locales", `${locale}.json`), "utf8")),
  ]),
);
const keyPattern = /(?:\bt|i18n\.t)\(\s*["'`]([^"'`$]+)["'`]/g;
const errors = [];

function lookup(dictionary, key) {
  return key.split(".").reduce((value, part) => value?.[part], dictionary);
}

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  for (const match of source.matchAll(keyPattern)) {
    const key = match[1];
    if (!/^(partner|partnerLanding|partnerPortal|publicSite|commercialPlans|publicCatalog|authPage|referral)\./.test(key)) continue;
    for (const locale of locales) {
      const value = lookup(dictionaries[locale], key);
      if (value === undefined || value === null || value === "") {
        errors.push(`${locale}: missing "${key}" (used in ${file})`);
      }
    }
  }
}
const conditionalPartnerAuthKeys = ["partnerEyebrow", "partnerHeadline", "partnerDescription", "partnerAreaLabel", "partnerEmailTitle", "partnerRegisterTitle", "partnerPasswordTitle"];
for (const locale of locales) {
  for (const suffix of conditionalPartnerAuthKeys) {
    const key = `authPage.${suffix}`;
    const value = lookup(dictionaries[locale], key);
    if (value === undefined || value === null || value === "") {
      errors.push(`${locale}: missing "${key}" (selected conditionally in Auth.jsx)`);
    }
  }
}
const publicCatalogModules = ["overview", "sales", "inventory", "finance", "customers", "website", "realEstate", "support", "products", "stock", "suppliers", "team", "reports", "menus", "employeeVouchers", "propertyManagement", "quality", "services", "appointments", "loyalty"];
for (const locale of locales) {
  for (const moduleName of publicCatalogModules) {
    for (const field of ["title", "description"]) {
      const key = `publicCatalog.modules.${moduleName}.${field}`;
      const value = lookup(dictionaries[locale], key);
      if (value === undefined || value === null || value === "") {
        errors.push(`${locale}: missing "${key}" (used dynamically in PublicPartnerCatalog.jsx)`);
      }
    }
  }
}
const ptPartnerPortal = JSON.stringify(dictionaries["pt-BR"].partnerPortal);
if (/[\u3040-\u30ff\u3400-\u9fff]/.test(ptPartnerPortal)) {
  errors.push("pt-BR: Japanese characters found in partnerPortal translations");
}
if (errors.length) {
  console.error("Localization check failed:");
  for (const error of [...new Set(errors)]) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log("Localization check passed for public pages and partner workspace (pt-BR, en, ja).");
}
