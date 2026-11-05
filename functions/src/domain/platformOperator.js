const operators = new Set([
  "yuri.takeo.miyazaki@gmail.com",
  "yuri_miyazaki26@hotmail.com",
]);

export function isPlatformOperator(token) {
  return token?.email_verified === true && operators.has(token.email?.toLowerCase());
}
