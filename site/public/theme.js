// Roda antes da página aparecer, para o modo escuro não piscar em branco. O resto fica em src/theme.jsx.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("tema"); } catch (e) { /* sem armazenamento: vale o sistema */ }
  var dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  if (dark) document.querySelector('meta[name="theme-color"]').content = "#000000";
})();
