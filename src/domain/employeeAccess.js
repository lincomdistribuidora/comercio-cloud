/** Caminhos públicos de acesso são limitados aos slugs gerados pela empresa. */
export function employeeLoginPath(value = "") {
  const path = String(value).replace(/^#\/?/, "").replace(/^\/+/, "").split("?")[0];
  return /^[a-z0-9-]+\/[a-z0-9-]+\/login$/.test(path) ? "/" + path : "";
}

/** O hash permite abrir e recarregar o login em hospedagens estáticas. */
export function employeeLoginUrl(path) {
  const valid = employeeLoginPath(path);
  return valid ? "/#" + valid : "";
}

export function employeePathFromLocation(location) {
  const hash = employeeLoginPath(location?.hash);
  return hash || employeeLoginPath(location?.pathname);
}

/** A seleção sempre usa associações autorizadas retornadas pelo servidor. */
export function requestedMembership(rows, path) {
  const valid = employeeLoginPath(path);
  return valid ? rows.find(row => employeeLoginPath(row.loginPath) === valid) : undefined;
}
