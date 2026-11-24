import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
const server = await createServer({ server: { middlewareMode: true } });
try {
  await server.ssrLoadModule("/src/i18n.js");
  const pages = await server.ssrLoadModule("/src/pages/WorkspacePages.jsx");
  const data = {
    settings: { name: "Teste", currency: "BRL", salePolicy: "automatic" },
    products: [],
    sales: [],
    movements: [],
    employees: [],
    customers: [],
    suppliers: [],
    entries: [],
    usage: { commands: 0, writes: 0 },
  };
  for (const name of [
    "Overview",
    "Products",
    "Stock",
    "Sales",
    "Team",
    "Finance",
    "Settings",
    "Usage",
  ]) {
    const html = renderToString(
      React.createElement(pages[name], {
        data,
        member: { role: "owner" },
        run: async () => true,
        loadPlatform: async () => {},
      }),
    );
    if (!html.length) throw Error(name + " vazio");
    console.log("Render OK:", name);
  }
} finally {
  await server.close();
}
