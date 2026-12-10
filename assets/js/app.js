/* ==========================================================================
   Jaiab · blog — aplicación
   Todo el contenido dinámico se escapa antes de insertarse en la página.
   ========================================================================== */
(function () {
  "use strict";

  const MD = window.JMD;
  const E = MD.escape;
  const A = MD.escapeAttr;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const TIPOS = {
    seguridad: "seguridad",
    nota: "nota",
    mensaje: "mensaje",
    reflexion: "reflexión",
    foto: "foto",
  };
  const TEMAS = ["oscuro", "ambar", "claro"];
  const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
  const FILE_RE = /^content\/[a-z0-9][a-z0-9/_-]*\.md$/;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- Almacenamiento local (opcional, nunca crítico) ---------------- */
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem("jaiab:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem("jaiab:" + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ }
    },
  };

  /* ---------------- Datos ---------------- */
  let DB = null;
  const textCache = new Map();

  const str = (v, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.slice(0, 60)) : []);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function cleanEntry(e, kind) {
    if (!e || !SLUG_RE.test(e.slug) || !FILE_RE.test(e.archivo) || e.archivo.includes("..")) return null;
    return {
      kind,
      slug: e.slug,
      titulo: str(e.titulo, 200) || e.slug,
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(e.fecha) ? e.fecha : "",
      tipo: kind === "apunte" ? "apunte" : (TIPOS[e.tipo] ? e.tipo : "nota"),
      etiquetas: arr(e.etiquetas),
      descripcion: str(e.descripcion, 400),
      portada: MD.safeUrl(str(e.portada, 400), true) || "",
      archivo: e.archivo,
      minutos: Number.isFinite(e.minutos) ? Math.max(1, Math.round(e.minutos)) : 1,
      materia: str(e.materia, 80),
      materia_slug: SLUG_RE.test(e.materia_slug) ? e.materia_slug : "",
      texto: norm(str(e.texto, 8000)),
    };
  }

  async function loadDB() {
    const res = await fetch("content/index.json", { cache: "no-cache", credentials: "same-origin" });
    if (!res.ok) throw new Error("No se pudo leer content/index.json");
    const raw = await res.json();
    const site = raw.site || {};
    DB = {
      site: {
        nombre: str(site.nombre, 60) || "Jaiab",
        titulo: str(site.titulo, 120) || "Jaiab",
        lema: str(site.lema, 200),
        bio: str(site.bio, 600),
        enlaces: Array.isArray(site.enlaces) ? site.enlaces.slice(0, 10).map((l) => ({ nombre: str(l && l.nombre, 40), url: MD.safeUrl(str(l && l.url, 300), false) })).filter((l) => l.nombre && l.url) : [],
        tips: Array.isArray(site.tips) ? site.tips.filter((t) => typeof t === "string").map((t) => t.slice(0, 400)).slice(0, 200) : [],
      },
      posts: (raw.posts || []).map((p) => cleanEntry(p, "post")).filter(Boolean),
      apuntes: (raw.apuntes || []).map((p) => cleanEntry(p, "apunte")).filter(Boolean),
      materias: (raw.materias || []).filter((m) => m && SLUG_RE.test(m.slug)).map((m) => ({ slug: m.slug, nombre: str(m.nombre, 80) || m.slug, descripcion: str(m.descripcion, 300) })),
      galeria: (raw.galeria || []).map((g) => ({ src: MD.safeUrl(str(g && g.src, 400), true), alt: str(g && g.alt, 200), slug: SLUG_RE.test(g && g.slug) ? g.slug : "" })).filter((g) => g.src),
      sobreMi: FILE_RE.test(raw.paginas && raw.paginas["sobre-mi"]) ? raw.paginas["sobre-mi"] : "",
    };
  }

  async function getText(file) {
    if (!FILE_RE.test(file) || file.includes("..")) throw new Error("Ruta no válida");
    if (textCache.has(file)) return textCache.get(file);
    const res = await fetch(file, { cache: "no-cache", credentials: "same-origin" });
    if (!res.ok) throw new Error("No encontrado");
    const t = await res.text();
    textCache.set(file, t);
    return t;
  }

  const allEntries = () => DB.posts.concat(DB.apuntes);
  const findPost = (slug) => DB.posts.find((p) => p.slug === slug);
  const findApunte = (slug) => DB.apuntes.find((p) => p.slug === slug);
  const hrefOf = (e) => (e.kind === "apunte" ? "#/apunte/" : "#/post/") + encodeURIComponent(e.slug);

  /* ---------------- Utilidades de presentación ---------------- */
  const fmt = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  function fecha(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return fmt.format(new Date(Date.UTC(y, m - 1, d)));
  }
  const badge = (e) => '<span class="badge t-' + A(e.tipo) + '">' + E(e.kind === "apunte" ? (e.materia || "apunte") : TIPOS[e.tipo]) + "</span>";
  const tagsHtml = (tags, asLinks) => tags.map((t) => asLinks
    ? '<a class="tag" href="#/tag/' + A(encodeURIComponent(t)) + '">' + E(t) + "</a>"
    : '<span class="tag">' + E(t) + "</span>").join(" ");

  function promptHtml(path, cmd, cursor) {
    return '<p class="cmd"><span><span class="p-user">jaiab</span><span class="p-at">@</span><span class="p-host">blog</span><span class="p-sep">:</span><span class="p-path">' +
      E(path) + '</span><span class="p-dollar">$</span></span><span class="cmd-text">' + E(cmd) + "</span>" + (cursor ? '<span class="cursor" aria-hidden="true"></span>' : "") + "</p>";
  }

  function lsRow(e) {
    return '<li><a href="' + A(hrefOf(e)) + '"><span class="perm">-rw-r--r--</span><span class="date">' + E(e.fecha) +
      '</span><span class="ls-title">' + E(e.titulo) + "</span>" + badge(e) + "</a></li>";
  }

  function card(e, studied) {
    const cover = e.portada ? '<div class="card-cover"><img src="' + A(e.portada) + '" alt="" loading="lazy" decoding="async"></div>' : "";
    return '<a class="card t-' + A(e.tipo) + '" href="' + A(hrefOf(e)) + '">' + cover +
      (studied ? '<span class="check" title="Estudiado">✓</span>' : "") +
      '<div class="card-meta">' + badge(e) + "<span>" + E(fecha(e.fecha)) + "</span><span>· " + e.minutos + " min</span></div>" +
      '<h3 class="card-title">' + E(e.titulo) + "</h3>" +
      (e.descripcion ? '<p class="card-desc">' + E(e.descripcion) + "</p>" : "") +
      (e.etiquetas.length ? '<div class="card-foot">' + tagsHtml(e.etiquetas, false) + "</div>" : "") +
      "</a>";
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }

  const main = $("#main");
  function mount(html, title, path) {
    main.innerHTML = '<div class="view">' + html + "</div>";
    document.title = title ? title + " · " + DB.site.nombre : DB.site.titulo;
    setPath(path);
  }

  function setPath(path) {
    $("#titlePath").textContent = path;
    $("#consolePath").textContent = path;
    Term.cwd = path;
  }

  /* ---------------- Vistas ---------------- */
  const BANNER = [
    "     ██╗ █████╗ ██╗ █████╗ ██████╗ ",
    "     ██║██╔══██╗██║██╔══██╗██╔══██╗",
    "     ██║███████║██║███████║██████╔╝",
    "██   ██║██╔══██║██║██╔══██║██╔══██╗",
    "╚█████╔╝██║  ██║██║██║  ██║██████╔╝",
    " ╚════╝ ╚═╝  ╚═╝╚═╝╚═╝  ╚═╝╚═════╝ ",
  ].join("\n");

  function randomTip() {
    const tips = DB.site.tips;
    return tips.length ? tips[Math.floor(Math.random() * tips.length)] : "Mantén tu sistema y tus aplicaciones siempre actualizados.";
  }

  function viewHome() {
    const latest = DB.posts.slice(0, 5);
    const materias = DB.materias.map((m) => ({ ...m, total: DB.apuntes.filter((a) => a.materia_slug === m.slug).length })).filter((m) => m.total);
    const links = DB.site.enlaces.map((l) => {
      const ext = /^https?:/i.test(l.url);
      return '<a class="btn" href="' + A(l.url) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + E(l.nombre) + (ext ? ' <span class="k">↗</span>' : "") + "</a>";
    }).join("");

    mount(
      '<section class="hero">' +
        '<pre class="banner" role="img" aria-label="' + A(DB.site.nombre) + '">' + E(BANNER) + "</pre>" +
        "<div>" + promptHtml("~", "whoami") +
        '<p class="hero-bio"><span class="typed" id="typed"></span><span class="cursor" aria-hidden="true"></span></p></div>' +
        '<div class="hero-links">' +
          '<a class="btn primary" href="#/blog"><span class="k">$</span> cd blog</a>' +
          '<a class="btn" href="#/apuntes"><span class="k">$</span> cd apuntes</a>' +
          '<button class="btn" type="button" data-action="term"><span class="k">&gt;_</span> consola</button>' + links +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="section-head">' + promptHtml("~", "ls -lt ~/blog | head -5") + '<a class="more" href="#/blog">ver todo →</a></div>' +
        (latest.length ? '<ul class="ls">' + latest.map(lsRow).join("") + "</ul>" : '<p class="empty">aún no hay publicaciones</p>') +
      "</section>" +

      (materias.length ?
      '<section class="section">' +
        '<div class="section-head">' + promptHtml("~", "ls -l ~/apuntes") + '<a class="more" href="#/apuntes">ver todo →</a></div>' +
        '<ul class="ls">' + materias.map((m) =>
          '<li><a href="#/apuntes/' + A(encodeURIComponent(m.slug)) + '"><span class="perm">drwxr-xr-x</span><span class="date">' + m.total + (m.total === 1 ? " archivo " : " archivos") +
          '</span><span class="ls-title"><span class="dir">' + E(m.nombre) + '/</span></span><span class="badge t-apunte">apuntes</span></a></li>').join("") + "</ul>" +
      "</section>" : "") +

      '<section class="section">' + promptHtml("~", "cat ~/.consejo_del_dia") +
        '<div class="tip-box"><span class="tip-label">consejo de seguridad</span><p id="tipText">' + E(randomTip()) + "</p>" +
        '<div class="tip-actions"><button class="btn" type="button" data-action="tip">otro consejo ↻</button></div></div>' +
      "</section>",
      "", "~"
    );
    typeText($("#typed"), DB.site.bio || DB.site.lema);
  }

  function typeText(el, text) {
    if (!el) return;
    if (reduceMotion) { el.textContent = text; return; }
    let i = 0;
    const token = (typeText._token = {});
    (function step() {
      if (token !== typeText._token || !el.isConnected) return;
      el.textContent = text.slice(0, i);
      i += text[i] === " " ? 1 : 2;
      if (i <= text.length + 1) setTimeout(step, 14);
      else el.textContent = text;
    })();
  }

  function viewBlog(tipoArg) {
    let tipo = TIPOS[tipoArg] ? tipoArg : "todos";
    let q = "";
    const counts = {};
    DB.posts.forEach((p) => { counts[p.tipo] = (counts[p.tipo] || 0) + 1; });
    const chips = ['<button class="chip" type="button" data-tipo="todos">todos <span class="faint">' + DB.posts.length + "</span></button>"]
      .concat(Object.keys(TIPOS).filter((t) => counts[t]).map((t) => '<button class="chip" type="button" data-tipo="' + A(t) + '">' + E(TIPOS[t]) + ' <span class="faint">' + counts[t] + "</span></button>"));

    mount(
      promptHtml("~/blog", "ls -la") +
      '<h1 class="page-title">Blog</h1>' +
      '<p class="page-sub">Notas, mensajes, recomendaciones de ciberseguridad y reflexiones.</p>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Filtrar por tipo">' + chips.join("") + "</div>" +
      '<label class="filter-input"><span>grep</span><input type="search" id="blogFilter" placeholder="filtrar…" maxlength="80" aria-label="Filtrar publicaciones"></label></div>' +
      '<div class="cards" id="cards"></div>',
      "Blog", "~/blog"
    );

    const draw = () => {
      const nq = norm(q.trim());
      const list = DB.posts.filter((p) => (tipo === "todos" || p.tipo === tipo) && (!nq || matches(p, nq)));
      $("#cards").innerHTML = list.length ? list.map((p) => card(p)).join("") : '<p class="empty">grep: sin resultados</p>';
      $$(".chip[data-tipo]").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.tipo === tipo)));
    };
    $$(".chip[data-tipo]").forEach((c) => c.addEventListener("click", () => {
      tipo = c.dataset.tipo;
      history.replaceState(null, "", tipo === "todos" ? "#/blog" : "#/blog/" + tipo);
      draw();
    }));
    $("#blogFilter").addEventListener("input", (ev) => { q = ev.target.value; draw(); });
    draw();
  }

  function matches(e, nq) {
    return nq.split(/\s+/).every((w) => norm(e.titulo).includes(w) || norm(e.descripcion).includes(w) || e.etiquetas.some((t) => norm(t).includes(w)) || norm(e.materia).includes(w) || e.texto.includes(w));
  }

  function viewApuntes(materiaArg) {
    let materia = DB.materias.some((m) => m.slug === materiaArg) ? materiaArg : "todas";
    let q = "";
    const leidos = new Set(store.get("leidos", []));
    const mats = DB.materias.filter((m) => DB.apuntes.some((a) => a.materia_slug === m.slug));
    const chips = ['<button class="chip" type="button" data-mat="todas">todas</button>']
      .concat(mats.map((m) => '<button class="chip" type="button" data-mat="' + A(m.slug) + '">' + E(m.nombre) + "</button>"));

    mount(
      promptHtml(materia === "todas" ? "~/apuntes" : "~/apuntes/" + materia, "tree -L 1") +
      '<h1 class="page-title">Apuntes</h1>' +
      '<p class="page-sub">Mis apuntes de estudio, abiertos para que cualquiera pueda leerlos y repasar. Puedes marcar los que ya estudiaste y descargarlos en PDF.</p>' +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Filtrar por materia">' + chips.join("") + "</div>" +
      '<label class="filter-input"><span>grep</span><input type="search" id="apFilter" placeholder="buscar en apuntes…" maxlength="80" aria-label="Buscar en apuntes"></label></div>' +
      '<div id="subjects"></div>',
      "Apuntes", materia === "todas" ? "~/apuntes" : "~/apuntes/" + materia
    );

    const draw = () => {
      const nq = norm(q.trim());
      const html = mats.filter((m) => materia === "todas" || m.slug === materia).map((m) => {
        const all = DB.apuntes.filter((a) => a.materia_slug === m.slug);
        const list = all.filter((a) => !nq || matches(a, nq));
        if (!list.length) return "";
        const done = all.filter((a) => leidos.has(a.slug)).length;
        const pct = Math.round((done / all.length) * 100);
        return '<section class="subject"><div class="subject-head"><h2>' + E(m.nombre) + '</h2><span class="dim">' + all.length + (all.length === 1 ? " apunte" : " apuntes") + "</span>" +
          '<div class="progress" title="Tu progreso (solo se guarda en este navegador)"><div class="progress-bar"><i data-w="' + pct + '"></i></div><span>' + done + "/" + all.length + "</span></div></div>" +
          (m.descripcion ? '<p class="page-sub">' + E(m.descripcion) + "</p>" : "") +
          '<div class="cards">' + list.map((a) => card(a, leidos.has(a.slug))).join("") + "</div></section>";
      }).join("");
      $("#subjects").innerHTML = html || '<p class="empty">grep: sin resultados</p>';
      $$(".progress-bar > i").forEach((i) => { i.style.width = Math.min(100, Math.max(0, Number(i.dataset.w) || 0)) + "%"; });
      $$(".chip[data-mat]").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.mat === materia)));
    };
    $$(".chip[data-mat]").forEach((c) => c.addEventListener("click", () => {
      materia = c.dataset.mat;
      history.replaceState(null, "", materia === "todas" ? "#/apuntes" : "#/apuntes/" + materia);
      setPath(materia === "todas" ? "~/apuntes" : "~/apuntes/" + materia);
      draw();
    }));
    $("#apFilter").addEventListener("input", (ev) => { q = ev.target.value; draw(); });
    draw();
  }

  async function viewArticle(e) {
    const isAp = e.kind === "apunte";
    const dir = isAp ? "~/apuntes/" + e.materia_slug : "~/blog";
    mount(promptHtml(dir, "cat " + e.slug + ".md", true), e.titulo, dir);

    let md;
    try { md = MD.stripFrontMatter(await getText(e.archivo)); }
    catch (err) { return viewNotFound(e.slug + ".md"); }
    const { html, toc } = MD.render(md);

    const siblings = isAp ? DB.apuntes.filter((a) => a.materia_slug === e.materia_slug) : DB.posts;
    const idx = siblings.indexOf(e);
    // Posts: lista ordenada de más nuevo a más antiguo. Apuntes: orden de estudio.
    const prev = isAp ? siblings[idx - 1] : siblings[idx + 1];
    const next = isAp ? siblings[idx + 1] : siblings[idx - 1];
    const leidos = new Set(store.get("leidos", []));
    const hasToc = toc.length >= 3;

    const tools = ['<button class="btn" type="button" data-action="copy-link">⧉ copiar enlace</button>'];
    if (isAp) {
      tools.push('<button class="btn" type="button" data-action="studied" aria-pressed="' + leidos.has(e.slug) + '">' + (leidos.has(e.slug) ? "✓ estudiado" : "○ marcar como estudiado") + "</button>");
      tools.push('<button class="btn" type="button" data-action="answers">⇕ mostrar respuestas</button>');
      tools.push('<button class="btn" type="button" data-action="focus" aria-pressed="false">◎ modo enfoque</button>');
      tools.push('<button class="btn" type="button" data-action="print">⎙ guardar PDF</button>');
    }

    mount(
      '<div class="article-wrap' + (hasToc ? " has-toc" : "") + '"><article>' +
        '<div class="crumb">' + promptHtml(dir, "cat " + e.slug + ".md").replace(/^<p class="cmd">|<\/p>$/g, "") + "</div>" +
        '<h1 class="article-title">' + E(e.titulo) + "</h1>" +
        '<div class="article-meta"><span class="perm">-rw-r--r--</span>' + badge(e) + "<span>" + E(fecha(e.fecha)) + "</span><span>" + e.minutos + " min de lectura</span>" + tagsHtml(e.etiquetas, true) + "</div>" +
        '<div class="article-tools">' + tools.join("") + "</div>" +
        (e.portada ? '<figure class="article-cover"><img src="' + A(e.portada) + '" alt="' + A(e.titulo) + '" decoding="async"></figure>' : "") +
        '<div class="prose" id="prose">' + html + "</div>" +
        '<nav class="pager" aria-label="Más publicaciones">' +
          (prev ? '<a class="prev" href="' + A(hrefOf(prev)) + '"><span class="lbl">← anterior</span>' + E(prev.titulo) + "</a>" : "<span></span>") +
          (next ? '<a class="next" href="' + A(hrefOf(next)) + '"><span class="lbl">siguiente →</span>' + E(next.titulo) + "</a>" : "") +
        "</nav>" +
      "</article>" +
      (hasToc ? '<aside class="toc" aria-label="Contenido"><div class="toc-title">contenido</div><ol>' +
        toc.map((t) => '<li class="lvl-' + t.level + '"><button type="button" data-target="' + A(t.id) + '">' + E(t.text) + "</button></li>").join("") + "</ol></aside>" : "") +
      "</div>",
      e.titulo, dir
    );
    main.dataset.slug = e.slug;
    if (hasToc) spyToc();
  }

  let tocObserver = null;
  function spyToc() {
    if (tocObserver) tocObserver.disconnect();
    if (!("IntersectionObserver" in window)) return;
    const btns = $$(".toc button");
    tocObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) btns.forEach((b) => b.classList.toggle("active", b.dataset.target === en.target.id));
      });
    }, { rootMargin: "0px 0px -70% 0px" });
    btns.forEach((b) => { const h = document.getElementById(b.dataset.target); if (h) tocObserver.observe(h); });
  }

  function viewGallery() {
    mount(
      promptHtml("~/galeria", "ls *.jpg *.png") +
      '<h1 class="page-title">Galería</h1>' +
      '<p class="page-sub">Todas las imágenes de las publicaciones. Haz clic para ampliar.</p>' +
      (DB.galeria.length
        ? '<div class="gallery">' + DB.galeria.map((g, i) => '<button type="button" data-gi="' + i + '"><img src="' + A(g.src) + '" alt="' + A(g.alt) + '" loading="lazy" decoding="async">' +
          (g.alt ? '<span class="g-cap">' + E(g.alt) + "</span>" : "") + "</button>").join("") + "</div>"
        : '<p class="empty">ls: no se encontraron imágenes</p>'),
      "Galería", "~/galeria"
    );
  }

  async function viewAbout() {
    mount(promptHtml("~", "cat sobre-mi.md", true), "Sobre mí", "~");
    let html = "<p>" + E(DB.site.bio) + "</p>";
    if (DB.sobreMi) {
      try { html = MD.render(MD.stripFrontMatter(await getText(DB.sobreMi))).html; } catch (e) { /* se usa la bio */ }
    }
    mount('<article>' + promptHtml("~", "cat sobre-mi.md") + '<h1 class="page-title">Sobre mí</h1><div class="prose">' + html + "</div></article>", "Sobre mí", "~");
  }

  function viewTag(tag) {
    const nt = norm(tag);
    const list = allEntries().filter((e) => e.etiquetas.some((t) => norm(t) === nt));
    mount(
      promptHtml("~", "grep -rl '#" + tag + "' .") +
      '<h1 class="page-title">#' + E(tag) + "</h1>" +
      '<p class="page-sub">' + list.length + (list.length === 1 ? " resultado" : " resultados") + "</p>" +
      (list.length ? '<div class="cards">' + list.map((e) => card(e)).join("") + "</div>" : '<p class="empty">grep: sin coincidencias</p>'),
      "#" + tag, "~"
    );
  }

  function viewNotFound(what) {
    mount(
      promptHtml("~", "cd " + what) +
      '<p class="err">bash: cd: ' + E(what) + ": No existe el archivo o el directorio</p>" +
      '<p class="dim">La página que buscas no existe o fue movida.</p>' +
      '<p><a class="btn primary" href="#/">cd ~</a></p>',
      "No encontrado", "~"
    );
  }

  /* ---------------- Router ---------------- */
  function parseHash() {
    const h = location.hash || "#/";
    if (!h.startsWith("#/")) return null;
    return h.slice(2).split("?")[0].split("/").filter(Boolean).slice(0, 3).map((p) => {
      try { return decodeURIComponent(p).slice(0, 120); } catch (e) { return ""; }
    });
  }

  let firstRoute = true;
  async function route() {
    const parts = parseHash();
    if (!parts) return; // ancla interna, no es una ruta
    const [sec = "", arg = ""] = parts;
    delete main.dataset.slug;
    document.body.classList.remove("focus");
    if (tocObserver) tocObserver.disconnect();
    closeSearch(); closeLightbox();

    let nav = sec;
    switch (sec) {
      case "": nav = "inicio"; viewHome(); break;
      case "blog": viewBlog(arg); break;
      case "post": { nav = "blog"; const p = findPost(arg); p ? await viewArticle(p) : viewNotFound(arg); break; }
      case "apuntes": viewApuntes(arg); break;
      case "apunte": { nav = "apuntes"; const a = findApunte(arg); a ? await viewArticle(a) : viewNotFound(arg); break; }
      case "galeria": viewGallery(); break;
      case "sobre-mi": await viewAbout(); break;
      case "tag": nav = ""; viewTag(arg); break;
      default: nav = ""; viewNotFound(sec);
    }
    $$(".tabs a").forEach((a) => a.classList.toggle("active", a.dataset.nav === nav));
    if (!firstRoute) {
      window.scrollTo({ top: 0, behavior: "instant" });
      main.focus({ preventScroll: true });
    }
    firstRoute = false;
  }

  /* ---------------- Acciones en el contenido (delegación) ---------------- */
  main.addEventListener("click", async (ev) => {
    const t = ev.target;
    if (!(t instanceof Element)) return;

    const copyBtn = t.closest("[data-copy]");
    if (copyBtn) {
      const code = copyBtn.closest(".codeblock").querySelector("code").textContent;
      const ok = await copyText(code);
      copyBtn.textContent = ok ? "copiado ✓" : "error";
      setTimeout(() => { copyBtn.textContent = "copiar"; }, 1500);
      return;
    }

    const anchor = t.closest("a[data-anchor]");
    if (anchor) {
      ev.preventDefault();
      const target = document.getElementById(anchor.dataset.anchor);
      if (target) target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      return;
    }

    const tocBtn = t.closest(".toc button[data-target]");
    if (tocBtn) {
      const target = document.getElementById(tocBtn.dataset.target);
      if (target) target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      return;
    }

    const img = t.closest(".prose img, .article-cover img");
    if (img && !img.closest("a")) {
      const imgs = $$(".article-cover img, .prose img", main).filter((i) => !i.closest("a"));
      openLightbox(imgs.map((i) => ({ src: i.getAttribute("src"), alt: i.getAttribute("alt") || "" })), imgs.indexOf(img));
      return;
    }

    const g = t.closest("[data-gi]");
    if (g) {
      openLightbox(DB.galeria.map((x) => ({ src: x.src, alt: x.alt, slug: x.slug })), Number(g.dataset.gi) || 0);
      return;
    }

    const act = t.closest("[data-action]");
    if (!act) return;
    switch (act.dataset.action) {
      case "term": Term.open(); break;
      case "tip": { const p = $("#tipText"); if (p) p.textContent = randomTip(); break; }
      case "copy-link": toast((await copyText(location.href)) ? "Enlace copiado" : "No se pudo copiar"); break;
      case "studied": {
        const slug = main.dataset.slug;
        const set = new Set(store.get("leidos", []));
        if (set.has(slug)) set.delete(slug); else set.add(slug);
        store.set("leidos", Array.from(set).filter((s) => SLUG_RE.test(s)).slice(0, 2000));
        const on = set.has(slug);
        act.setAttribute("aria-pressed", String(on));
        act.textContent = on ? "✓ estudiado" : "○ marcar como estudiado";
        toast(on ? "Marcado como estudiado" : "Marca quitada");
        break;
      }
      case "answers": {
        const ds = $$("#prose details");
        const open = ds.some((d) => !d.open);
        ds.forEach((d) => { d.open = open; });
        act.textContent = open ? "⇕ ocultar respuestas" : "⇕ mostrar respuestas";
        break;
      }
      case "focus": {
        const on = document.body.classList.toggle("focus");
        act.setAttribute("aria-pressed", String(on));
        if (on) toast("Modo enfoque · Esc para salir");
        break;
      }
      case "print": window.print(); break;
    }
  });

  window.addEventListener("beforeprint", () => { $$("#prose details").forEach((d) => { d.open = true; }); });

  /* ---------------- Visor de imágenes ---------------- */
  const LB = { list: [], i: 0, opener: null };
  function openLightbox(list, i) {
    if (!list.length) return;
    LB.list = list; LB.i = Math.max(0, i); LB.opener = document.activeElement;
    $("#lightbox").hidden = false;
    document.body.style.overflow = "hidden";
    showLb();
    $("#lbClose").focus();
  }
  function showLb() {
    const it = LB.list[LB.i];
    const src = MD.safeUrl(it.src, true);
    if (!src) return;
    $("#lbImg").src = src;
    $("#lbImg").alt = it.alt;
    const cap = $("#lbCap");
    cap.textContent = it.alt + (LB.list.length > 1 ? "  (" + (LB.i + 1) + "/" + LB.list.length + ")" : "");
    if (it.slug && findPost(it.slug)) {
      const a = document.createElement("a");
      a.href = "#/post/" + encodeURIComponent(it.slug);
      a.textContent = "  → ver publicación";
      cap.appendChild(a);
    }
    $("#lbPrev").hidden = $("#lbNext").hidden = LB.list.length < 2;
  }
  function closeLightbox() {
    const lb = $("#lightbox");
    if (lb.hidden) return;
    lb.hidden = true;
    document.body.style.overflow = "";
    $("#lbImg").removeAttribute("src");
    if (LB.opener && LB.opener.focus) LB.opener.focus();
  }
  const lbMove = (d) => { LB.i = (LB.i + d + LB.list.length) % LB.list.length; showLb(); };
  $("#lbClose").addEventListener("click", closeLightbox);
  $("#lbPrev").addEventListener("click", () => lbMove(-1));
  $("#lbNext").addEventListener("click", () => lbMove(1));
  $("#lightbox").addEventListener("click", (ev) => { if (ev.target.id === "lightbox") closeLightbox(); });

  /* ---------------- Buscador ---------------- */
  const searchModal = $("#searchModal");
  const searchIn = $("#searchIn");
  const searchResults = $("#searchResults");
  let searchSel = 0;

  function openSearch(prefill) {
    searchModal.hidden = false;
    searchIn.value = prefill || "";
    drawSearch();
    searchIn.focus();
  }
  function closeSearch() { searchModal.hidden = true; }

  function search(q) {
    const nq = norm(q.trim());
    if (!nq) return allEntries().slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 8);
    const words = nq.split(/\s+/);
    return allEntries().map((e) => {
      let score = 0;
      for (const w of words) {
        let s = 0;
        if (norm(e.titulo).includes(w)) s += 5;
        if (e.etiquetas.some((t) => norm(t).includes(w))) s += 3;
        if (norm(e.descripcion).includes(w) || norm(e.materia).includes(w)) s += 2;
        if (e.texto.includes(w)) s += 1;
        if (!s) return null;
        score += s;
      }
      return { e, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12).map((x) => x.e);
  }

  function drawSearch() {
    const res = search(searchIn.value);
    searchSel = 0;
    searchResults.innerHTML = res.length
      ? res.map((e, i) => '<li><a href="' + A(hrefOf(e)) + '"' + (i === 0 ? ' class="sel"' : "") + '><span class="r-title">' + E(e.titulo) + "</span>" + badge(e) + "</a></li>").join("")
      : '<li class="r-empty">grep: sin coincidencias para «' + E(searchIn.value.slice(0, 60)) + "»</li>";
  }
  searchIn.addEventListener("input", drawSearch);
  searchIn.addEventListener("keydown", (ev) => {
    const items = $$("a", searchResults);
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!items.length) return;
      searchSel = (searchSel + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle("sel", i === searchSel));
      items[searchSel].scrollIntoView({ block: "nearest" });
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      if (items[searchSel]) location.hash = items[searchSel].getAttribute("href");
    }
  });
  searchModal.addEventListener("click", (ev) => { if (ev.target === searchModal) closeSearch(); });
  $("#btnSearch").addEventListener("click", () => openSearch());

  /* ---------------- Tema ---------------- */
  function applyTheme(t) {
    if (!TEMAS.includes(t)) return false;
    document.documentElement.setAttribute("data-theme", t);
    store.set("tema", t);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--surface").trim() || "#0d131a");
    return true;
  }
  $("#btnTheme").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = TEMAS[(TEMAS.indexOf(cur) + 1) % TEMAS.length];
    applyTheme(next);
    toast("Tema: " + next);
  });

  /* ==========================================================================
     Consola interactiva
     ========================================================================== */
  const Term = {
    cwd: "~",
    history: [],
    hIndex: 0,
    el: $("#console"),
    out: $("#consoleOut"),
    input: $("#consoleIn"),
    greeted: false,

    open() {
      this.el.hidden = false;
      $("#btnTerm").setAttribute("aria-expanded", "true");
      if (!this.greeted) {
        this.greeted = true;
        this.print([["Bienvenido a la consola de ", "out"], [DB ? DB.site.nombre : "Jaiab", "ok"], [". Escribe ", "out"], ["help", "ok"], [" para ver los comandos.", "out"]]);
        this.print([["Consejo: usa Tab para autocompletar y ↑ ↓ para el historial.", "dim"]]);
      }
      this.input.focus();
    },
    close() {
      this.el.hidden = true;
      $("#btnTerm").setAttribute("aria-expanded", "false");
    },
    toggle() { this.el.hidden ? this.open() : this.close(); },

    /** Imprime una línea. parts: string | Node | [texto, clase] */
    print(parts, cls) {
      const p = document.createElement("p");
      p.className = "line " + (cls || "out");
      (Array.isArray(parts) ? parts : [parts]).forEach((part) => {
        if (part instanceof Node) p.appendChild(part);
        else if (Array.isArray(part)) { const s = document.createElement("span"); s.className = part[1] || ""; s.textContent = part[0]; p.appendChild(s); }
        else p.appendChild(document.createTextNode(String(part)));
      });
      this.out.appendChild(p);
      while (this.out.childElementCount > 400) this.out.firstElementChild.remove();
      this.out.scrollTop = this.out.scrollHeight;
    },
    link(text, onClick) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "term-link"; b.textContent = text;
      b.addEventListener("click", onClick);
      return b;
    },
    go(hash) { location.hash = hash; },

    run(raw) {
      const line = raw.trim().slice(0, 200);
      const echo = document.createElement("span");
      $(".console-prompt").childNodes.forEach((n) => {
        const c = n.cloneNode(true);
        if (c.removeAttribute) c.removeAttribute("id");
        echo.appendChild(c);
      });
      echo.querySelector(".p-path").textContent = this.cwd;
      this.print([echo, line], "echo");
      if (!line) return;
      if (this.history[this.history.length - 1] !== line) this.history.push(line);
      if (this.history.length > 100) this.history.shift();
      this.hIndex = this.history.length;

      const [name, ...args] = line.split(/\s+/);
      const cmd = COMMANDS[name.toLowerCase()];
      if (!cmd) {
        this.print([["bash: " + name + ": orden no encontrada. Escribe ", "err"], ["help", "ok"], [" para ver los comandos.", "err"]]);
        return;
      }
      try { cmd.run.call(this, args); } catch (e) { this.print([["error: " + e.message, "err"]]); }
    },
  };

  function resolveDir(arg, cwd) {
    let a = (arg || "~").replace(/\/+$/, "");
    if (a === "" || a === "~") return "~";
    if (a === "..") { const parts = cwd.split("/"); parts.pop(); return parts.join("/") || "~"; }
    if (a === ".") return cwd;
    if (a.startsWith("~/")) a = a.slice(2);
    else if (a.startsWith("/")) a = a.slice(1);
    else if (cwd !== "~") a = cwd.slice(2) + "/" + a;
    return "~/" + a;
  }

  function dirToHash(dir) {
    if (dir === "~") return "#/";
    const p = dir.slice(2).split("/");
    if (p[0] === "blog" && p.length === 1) return "#/blog";
    if (p[0] === "blog" && TIPOS[p[1]] && p.length === 2) return "#/blog/" + p[1];
    if (p[0] === "apuntes" && p.length === 1) return "#/apuntes";
    if (p[0] === "apuntes" && p.length === 2 && DB.materias.some((m) => m.slug === p[1])) return "#/apuntes/" + p[1];
    if ((p[0] === "galeria" || p[0] === "galería") && p.length === 1) return "#/galeria";
    return null;
  }

  function findBySlug(name) {
    const s = String(name || "").replace(/^.*\//, "").replace(/\.md$/i, "").toLowerCase();
    if (s === "sobre-mi" || s === "sobre-mí") return { special: "#/sobre-mi" };
    return allEntries().find((e) => e.slug === s);
  }

  const COMMANDS = {
    help: {
      desc: "muestra esta ayuda",
      run() {
        this.print([["Comandos disponibles:", "ok"]]);
        Object.keys(COMMANDS).filter((k) => !COMMANDS[k].hidden).forEach((k) => {
          this.print([[k + (COMMANDS[k].usage ? " " + COMMANDS[k].usage : ""), "help-cmd"], [COMMANDS[k].desc, "dim"]]);
        });
      },
    },
    ls: {
      usage: "[dir]", desc: "lista el contenido de un directorio",
      run(args) {
        const target = args.find((a) => !a.startsWith("-"));
        let dir = resolveDir(target || this.cwd, this.cwd);
        if (target && !dirToHash(dir)) dir = resolveDir(target, "~");
        const p = dir === "~" ? [] : dir.slice(2).split("/");
        const row = (perm, label, onClick, extra) => this.print([[perm + "  ", "faint"], extra ? [extra + "  ", "dim"] : "", this.link(label, onClick)]);
        if (dir === "~") {
          row("drwxr-xr-x", "blog/", () => this.go("#/blog"));
          row("drwxr-xr-x", "apuntes/", () => this.go("#/apuntes"));
          row("drwxr-xr-x", "galeria/", () => this.go("#/galeria"));
          row("-rw-r--r--", "sobre-mi.md", () => this.go("#/sobre-mi"));
        } else if (p[0] === "blog") {
          const list = DB.posts.filter((x) => !p[1] || x.tipo === p[1]);
          if (!list.length) return this.print([["(vacío)", "dim"]]);
          list.forEach((x) => row("-rw-r--r--", x.slug + ".md", () => this.go(hrefOf(x)), x.fecha));
        } else if (p[0] === "apuntes" && !p[1]) {
          DB.materias.forEach((m) => {
            const n = DB.apuntes.filter((a) => a.materia_slug === m.slug).length;
            if (n) row("drwxr-xr-x", m.slug + "/", () => this.go("#/apuntes/" + m.slug), String(n).padStart(3, " "));
          });
        } else if (p[0] === "apuntes") {
          const list = DB.apuntes.filter((a) => a.materia_slug === p[1]);
          if (!list.length) return this.print([["ls: no se puede acceder a '" + dir + "': No existe el directorio", "err"]]);
          list.forEach((x) => row("-rw-r--r--", x.slug + ".md", () => this.go(hrefOf(x)), x.fecha));
        } else if (p[0] === "galeria" || p[0] === "galería") {
          DB.galeria.forEach((g, i) => row("-rw-r--r--", (g.src.split("/").pop() || "imagen"), () => { this.go("#/galeria"); setTimeout(() => openLightbox(DB.galeria, i), 50); }));
          if (!DB.galeria.length) this.print([["(vacío)", "dim"]]);
        } else {
          this.print([["ls: no se puede acceder a '" + (args[0] || dir) + "': No existe el archivo o el directorio", "err"]]);
        }
      },
    },
    cd: {
      usage: "<dir>", desc: "entra a una sección (blog, apuntes, galeria, ~)",
      run(args) {
        const h = dirToHash(resolveDir(args[0], this.cwd)) || dirToHash(resolveDir(args[0], "~"));
        if (!h) return this.print([["bash: cd: " + (args[0] || "") + ": No existe el archivo o el directorio", "err"]]);
        this.go(h);
      },
    },
    cat: {
      usage: "<archivo>", desc: "abre una publicación o apunte",
      run(args) {
        if (!args[0]) return this.print([["uso: cat <archivo>   (prueba con ls)", "dim"]]);
        if (/^\.?consejo/.test(args[0].replace(/^~\//, ""))) return COMMANDS.tip.run.call(this);
        const e = findBySlug(args[0]);
        if (!e) return this.print([["cat: " + args[0] + ": No existe el archivo o el directorio", "err"]]);
        this.go(e.special || hrefOf(e));
        this.print([["abriendo " + (e.titulo || "sobre-mi") + "…", "dim"]]);
      },
    },
    open: { usage: "<archivo>", desc: "igual que cat", hidden: true, run(args) { COMMANDS.cat.run.call(this, args); } },
    grep: {
      usage: "<texto>", desc: "busca en todo el blog y los apuntes",
      run(args) {
        const q = args.filter((a) => !a.startsWith("-")).join(" ");
        if (!q) return this.print([["uso: grep <texto>", "dim"]]);
        const res = search(q);
        if (!res.length) return this.print([["grep: sin coincidencias", "dim"]]);
        res.forEach((e) => this.print([[(e.kind === "apunte" ? "apuntes/" + e.materia_slug : "blog") + "/", "faint"], this.link(e.slug + ".md", () => this.go(hrefOf(e))), ["  " + e.titulo, "dim"]]));
      },
    },
    buscar: { usage: "<texto>", desc: "igual que grep", hidden: true, run(args) { COMMANDS.grep.run.call(this, args); } },
    find: { hidden: true, desc: "", run(args) { COMMANDS.grep.run.call(this, args.filter((a) => a !== "." && a !== "-name")); } },
    whoami: {
      desc: "¿quién soy?",
      run() {
        this.print([[DB.site.nombre, "ok"]]);
        this.print(DB.site.bio || DB.site.lema);
      },
    },
    tags: {
      desc: "lista todas las etiquetas",
      run() {
        const count = {};
        allEntries().forEach((e) => e.etiquetas.forEach((t) => { count[t] = (count[t] || 0) + 1; }));
        const keys = Object.keys(count).sort((a, b) => count[b] - count[a]);
        if (!keys.length) return this.print([["(sin etiquetas)", "dim"]]);
        keys.forEach((t) => this.print([this.link("#" + t, () => this.go("#/tag/" + encodeURIComponent(t))), ["  (" + count[t] + ")", "dim"]]));
      },
    },
    tip: { desc: "un consejo de ciberseguridad al azar", run() { this.print([["» ", "ok"], randomTip()]); } },
    theme: {
      usage: "[oscuro|ambar|claro]", desc: "cambia el tema de colores",
      run(args) {
        if (!args[0]) return this.print([["temas: " + TEMAS.join(", ") + "   (actual: " + document.documentElement.getAttribute("data-theme") + ")", "dim"]]);
        const t = norm(args[0]);
        if (applyTheme(t)) this.print([["tema cambiado a " + t, "ok"]]);
        else this.print([["theme: tema desconocido. Opciones: " + TEMAS.join(", "), "err"]]);
      },
    },
    search: { usage: "", desc: "abre el buscador", run() { this.close(); openSearch(); } },
    neofetch: {
      desc: "información del sistema",
      run() {
        const info = [
          ["usuario", DB.site.nombre.toLowerCase() + "@blog"],
          ["publicaciones", String(DB.posts.length)],
          ["apuntes", String(DB.apuntes.length)],
          ["materias", String(DB.materias.length)],
          ["imágenes", String(DB.galeria.length)],
          ["tema", document.documentElement.getAttribute("data-theme")],
          ["shell", "jaiab-sh 1.0"],
          ["seguridad", "CSP estricta · sin scripts externos"],
        ];
        const logo = ["   ▄▄▄▄▄   ", "  █ ▄▄▄ █  ", "  █ █▄█ █  ", "  █▄▄▄▄▄█  ", "   ▀▀▀▀▀   "];
        info.forEach((r, i) => this.print([[(logo[i] || "           ") + "  ", "ok"], [r[0].padEnd(14, " "), "ok"], r[1]]));
      },
    },
    pwd: { desc: "muestra el directorio actual", run() { this.print(this.cwd.replace("~", "/home/jaiab")); } },
    date: { desc: "fecha y hora actual", run() { this.print(new Date().toLocaleString("es-PE", { dateStyle: "full", timeStyle: "short" })); } },
    echo: { usage: "<texto>", desc: "repite el texto", hidden: true, run(args) { this.print(args.join(" ")); } },
    history: { desc: "historial de comandos", run() { this.history.forEach((h, i) => this.print([[String(i + 1).padStart(4, " ") + "  ", "faint"], h])); } },
    clear: { desc: "limpia la consola", run() { this.out.textContent = ""; } },
    exit: { desc: "cierra la consola", run() { this.close(); } },
    sudo: { hidden: true, desc: "", run() { this.print([["jaiab no está en el archivo sudoers. Este incidente será reportado. ;)", "warn"]]); } },
    rm: { hidden: true, desc: "", run() { this.print([["rm: permiso denegado. Buen intento :)", "warn"]]); } },
    hack: { hidden: true, desc: "", run() { this.print([["El mejor hack es aprender todos los días. Escribe ", "ok"], ["tip", "ok"], [".", "ok"]]); } },
  };

  // Teclado de la consola
  Term.input.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowUp") {
      ev.preventDefault();
      if (Term.hIndex > 0) Term.hIndex--;
      Term.input.value = Term.history[Term.hIndex] || "";
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      if (Term.hIndex < Term.history.length) Term.hIndex++;
      Term.input.value = Term.history[Term.hIndex] || "";
    } else if (ev.key === "Tab") {
      ev.preventDefault();
      autocomplete();
    } else if (ev.key === "l" && ev.ctrlKey) {
      ev.preventDefault();
      Term.out.textContent = "";
    }
  });
  $("#consoleForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const v = Term.input.value;
    Term.input.value = "";
    Term.run(v);
  });

  function autocomplete() {
    const val = Term.input.value;
    const parts = val.split(/\s+/);
    const last = parts[parts.length - 1] || "";
    let cands;
    if (parts.length <= 1) cands = Object.keys(COMMANDS).filter((k) => !COMMANDS[k].hidden);
    else {
      const cmd = parts[0];
      if (cmd === "theme") cands = TEMAS.slice();
      else if (cmd === "cd" || cmd === "ls") cands = ["blog/", "apuntes/", "galeria/", "~", ".."].concat(DB.materias.map((m) => "apuntes/" + m.slug + "/"));
      else cands = allEntries().map((e) => e.slug + ".md").concat(["sobre-mi.md"]);
    }
    const hits = cands.filter((c) => c.startsWith(last));
    if (hits.length === 1) {
      parts[parts.length - 1] = hits[0];
      Term.input.value = parts.join(" ") + (parts.length === 1 ? " " : "");
    } else if (hits.length > 1) {
      let prefix = hits[0];
      hits.forEach((h) => { while (!h.startsWith(prefix)) prefix = prefix.slice(0, -1); });
      if (prefix.length > last.length) { parts[parts.length - 1] = prefix; Term.input.value = parts.join(" "); }
      else Term.print(hits.join("    "), "dim");
    }
  }

  $("#btnTerm").addEventListener("click", () => Term.toggle());
  $("#consoleClose").addEventListener("click", () => Term.close());
  $("#footerTerm").addEventListener("click", () => Term.open());
  $("#skip").addEventListener("click", () => main.focus());

  /* ---------------- Atajos de teclado ---------------- */
  document.addEventListener("keydown", (ev) => {
    const typing = ev.target instanceof HTMLElement && (ev.target.matches("input, textarea, [contenteditable]"));
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); Term.toggle(); return; }
    if (ev.key === "Escape") {
      if (!$("#lightbox").hidden) return closeLightbox();
      if (!searchModal.hidden) return closeSearch();
      if (!Term.el.hidden) return Term.close();
      if (document.body.classList.contains("focus")) {
        document.body.classList.remove("focus");
        const b = $('[data-action="focus"]'); if (b) b.setAttribute("aria-pressed", "false");
      }
      return;
    }
    if (!$("#lightbox").hidden) {
      if (ev.key === "ArrowLeft") lbMove(-1);
      if (ev.key === "ArrowRight") lbMove(1);
      if (ev.key === "Tab") { ev.preventDefault(); $("#lbClose").focus(); }
      return;
    }
    if (!typing && ev.key === "/") { ev.preventDefault(); openSearch(); }
  });

  /* ---------------- Inicio ---------------- */
  async function start() {
    try {
      await loadDB();
    } catch (e) {
      main.innerHTML = '<div class="boot"><p><span class="err">[FALLO]</span> No se pudo cargar el contenido.</p><p class="dim">Si estás viéndolo en tu PC, abre el sitio con un servidor local (python3 -m http.server).</p></div>';
      return;
    }
    $("#footerText").textContent = "© " + new Date().getFullYear() + " " + DB.site.nombre;
    window.addEventListener("hashchange", route);
    route();
  }
  start();
})();
