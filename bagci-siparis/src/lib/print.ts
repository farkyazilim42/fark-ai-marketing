/** A4 print: Yaşpasta (wide) → landscape; diğer gruplar → portrait. */
export function printActiveSheet(opts: { landscape: boolean }) {
  const existing = document.getElementById("bagci-print-page");
  existing?.remove();

  const style = document.createElement("style");
  style.id = "bagci-print-page";
  style.textContent = `@page { size: A4 ${opts.landscape ? "landscape" : "portrait"}; margin: 8mm; }`;
  document.head.appendChild(style);

  const cleanup = () => {
    style.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);

  // Electron / Chromium
  window.print();

  // Fallback cleanup if afterprint never fires
  window.setTimeout(cleanup, 60_000);
}
