// Aplica el tema claro/oscuro antes del primer render para evitar parpadeo.
// Sigue la preferencia del sistema salvo que el usuario la haya cambiado.
(function () {
  var stored = null;
  try {
    stored = localStorage.getItem("br-theme");
  } catch (e) {
    /* almacenamiento bloqueado: se usa la preferencia del sistema */
  }
  var dark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
})();
