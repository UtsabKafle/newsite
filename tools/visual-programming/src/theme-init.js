(() => {
  let stored = null;
  try { stored = localStorage.getItem("consica-theme") || localStorage.getItem("nexora-theme"); } catch { /* storage may be unavailable */ }
  const theme = stored || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  document.documentElement.setAttribute("data-theme", theme === "light" ? "light" : "dark");
})();
