/** Exportação temporária nunca é habilitada em build de produção ou no adaptador Firebase novo. */
export function legacyExportEnabled(env, hostname) {
  return (
    env?.DEV === true &&
    env.VITE_ENABLE_LEGACY_EXPORT === "true" &&
    env.VITE_DATA_ADAPTER !== "firebase" &&
    ["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname)
  );
}
/** Oculto no sidebar por padrão, mesmo quando o exportador técnico está habilitado. */
export function legacyExportMenuVisible(env, hostname) {
  return (
    env?.VITE_SHOW_LEGACY_EXPORT_MENU === "true" &&
    legacyExportEnabled(env, hostname)
  );
}
/** Usa configuração web do projeto antigo; senha e credencial administrativa não pertencem ao .env VITE. */
export function legacyExportConfig(env, hostname) {
  if (!legacyExportEnabled(env, hostname))
    throw Error(
      "Exportação temporária disponível apenas no Vite local, em modo demo, com a opção habilitada.",
    );
  const projectId = String(env.VITE_LEGACY_FIREBASE_PROJECT_ID || "").trim(),
    apiKey = String(env.VITE_LEGACY_FIREBASE_API_KEY || "").trim();
  if (projectId !== "distribuidora-play-boy")
    throw Error(
      "O projeto de origem deve ser distribuidora-play-boy. Não use comercio-cloud aqui.",
    );
  if (!apiKey)
    throw Error("Preencha VITE_LEGACY_FIREBASE_API_KEY no .env.local.");
  return {
    apiKey,
    projectId,
    authDomain:
      env.VITE_LEGACY_FIREBASE_AUTH_DOMAIN || projectId + ".firebaseapp.com",
    ...(env.VITE_LEGACY_FIREBASE_APP_ID
      ? { appId: env.VITE_LEGACY_FIREBASE_APP_ID }
      : {}),
  };
}
/** Pagina todas as tabelas, sem download parcial se alguma leitura falhar. */
export async function collectLegacyExport(
  readPage,
  { onProgress = () => {}, signal, maxRows = 20000 } = {},
) {
  const result = {
    format: "orbita-legacy-v1",
    sourceProjectId: "distribuidora-play-boy",
    startedAt: new Date().toISOString(),
  };
  for (const name of ["produtos", "clientes", "vendas"]) {
    const rows = [],
      seen = new Set();
    let cursor = null;
    while (true) {
      if (signal?.aborted) throw Error("Exportação cancelada.");
      const page = await readPage(name, cursor);
      if (signal?.aborted) throw Error("Exportação cancelada.");
      if (!Array.isArray(page.rows)) throw Error("Página inválida.");
      for (const row of page.rows) {
        if (!row.id || seen.has(row.id))
          throw Error("IDs repetidos na leitura. Refaça a exportação.");
        seen.add(row.id);
        rows.push(row);
      }
      if (rows.length > maxRows)
        throw Error(
          "A coleção " +
            name +
            " excede 20.000 registros. É necessário adaptar os limites antes de migrar.",
        );
      onProgress({ collection: name, count: rows.length });
      if (!page.nextCursor) break;
      if (page.nextCursor === cursor) throw Error("Cursor não avançou.");
      cursor = page.nextCursor;
    }
    result[name] = rows;
  }
  result.exportedAt = new Date().toISOString();
  return result;
}
/** Mensagens de erro não exibem senha, token nem configuração de credenciais. */
export function legacyExportError(error) {
  const code = error?.code || "";
  if (code === "permission-denied")
    return "A conta antiga não tem permissão para ler todas as coleções. Use o usuário administrador do sistema antigo. As regras de produção não serão alteradas.";
  if (
    [
      "auth/invalid-credential",
      "auth/wrong-password",
      "auth/user-not-found",
      "auth/invalid-email",
    ].includes(code)
  )
    return "E-mail ou senha do sistema antigo inválidos.";
  if (code === "auth/operation-not-allowed")
    return "Acesso por e-mail/senha não está habilitado no Firebase antigo.";
  if (code === "auth/unauthorized-domain")
    return "O Firebase antigo não autoriza este domínio local para autenticação.";
  if (code === "auth/too-many-requests")
    return "Muitas tentativas. Aguarde antes de tentar novamente.";
  if (code === "auth/network-request-failed" || code === "unavailable")
    return "Falha de rede. Nenhum arquivo parcial foi gerado. Tente novamente.";
  if (code) return "Não foi possível acessar o Firebase antigo (" + code + ").";
  return error?.message || "Falha na exportação.";
}

/** O ID real do documento prevalece; um id gravado antigo é preservado como alias para vínculos. */
export function legacyDocument(id, data) {
  return {
    ...data,
    ...(data.id && data.id !== id ? { legacyEmbeddedId: String(data.id) } : {}),
    id,
  };
}
