/** Data no formato que o campo de dia e hora do navegador espera. */
export const paraCampo = (t: number) => {
  const d = new Date(t); const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
};
