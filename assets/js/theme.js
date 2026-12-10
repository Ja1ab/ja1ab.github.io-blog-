/* Aplica el tema guardado antes de pintar la página (evita parpadeo). */
(function () {
  try {
    var t = localStorage.getItem("jaiab:tema");
    t = t ? JSON.parse(t) : null;
    if (t === "oscuro" || t === "ambar" || t === "claro") document.documentElement.setAttribute("data-theme", t);
  } catch (e) { /* almacenamiento no disponible: se usa el tema por defecto */ }
})();
