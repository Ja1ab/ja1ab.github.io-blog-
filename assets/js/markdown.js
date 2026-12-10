/* ==========================================================================
   Markdown seguro para el blog de Jaiab
   --------------------------------------------------------------------------
   - NO admite HTML crudo: todo el texto se escapa antes de convertirse.
   - Solo permite enlaces http(s), mailto, rutas relativas y anclas.
   - Las imágenes solo pueden ser rutas del propio sitio o https.
   - Sin eval, sin new Function, sin dependencias externas.
   ========================================================================== */
(function () {
  "use strict";

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;", "=": "&#61;" };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
  const escAttr = (s) => String(s).replace(/[&<>"'`=]/g, (c) => ESC[c]);

  /** Devuelve la URL si es segura, o null. */
  function safeUrl(raw, isImage) {
    if (typeof raw !== "string") return null;
    const u = raw.trim();
    if (!u || u.length > 2048) return null;
    if (/[\u0000-\u0020\u007F-\u009F<>"'`\\]/.test(u)) return null;
    if (u.startsWith("//")) return null; // protocolo relativo: no
    const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(u);
    if (m) {
      const scheme = m[1].toLowerCase();
      if (isImage) return scheme === "https" ? u : null;
      return scheme === "http" || scheme === "https" || scheme === "mailto" ? u : null;
    }
    return u; // relativa o ancla
  }

  function slugify(text) {
    return String(text)
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim().replace(/\s+/g, "-").replace(/-+/g, "-")
      .slice(0, 80) || "seccion";
  }

  /* ---------------- Resaltado de código (tokenizador seguro) ---------------- */
  const KW = {
    bash: "if then else elif fi for while until do done case esac in function return local export source alias unset readonly shift break continue exit set",
    bashB: "echo printf cd ls cat grep sudo apt chmod chown mkdir rm cp mv find awk sed curl wget ssh scp git python3 pip nmap whoami id ps kill touch head tail sort uniq wc tar unzip exiftool openssl gpg ping ip ss",
    python: "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case",
    pythonB: "print len range open str int float list dict set tuple input type isinstance enumerate zip map filter sorted sum min max abs super self",
    c: "auto break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while bool class namespace using public private protected virtual template typename new delete this try catch throw true false nullptr const_cast static_cast override friend operator include define",
    cB: "std cout cin endl string vector map printf scanf malloc free size_t main",
    js: "await break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new of return super switch this throw try typeof var void while with yield async true false null undefined",
    jsB: "console document window JSON Math Promise fetch Array Object String Number Map Set Error",
    sql: "select from where and or not insert into values update set delete create table drop alter join left right inner outer on as group by order having limit union distinct null is like in exists primary key foreign references index view",
    sqlB: "count sum avg min max",
    ps: "if else elseif foreach for while do switch function param return try catch finally throw begin process end",
    psB: "Get-ChildItem Get-Process Set-ExecutionPolicy Write-Host Get-Content Invoke-WebRequest Get-Acl Set-Acl New-Item Remove-Item",
  };
  const set = (s, ci) => new Set(s.split(/\s+/).map((w) => (ci ? w.toLowerCase() : w)));
  const NUM = String.raw`\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b`;
  const LANGS = {
    bash: { re: String.raw`((?<![\w$])#.*$)|("(?:\\.|[^"\\])*"|'[^']*')|(${NUM})|(\$\{?[\w@#?*!-]+\}?)|([A-Za-z_][\w-]*)`, kw: set(KW.bash), b: set(KW.bashB) },
    python: { re: String.raw`(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|[rbfu]{0,2}"(?:\\.|[^"\\])*"|[rbfu]{0,2}'(?:\\.|[^'\\])*')|(${NUM})|(@\w+)|([A-Za-z_]\w*)`, kw: set(KW.python), b: set(KW.pythonB) },
    c: { re: String.raw`(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(${NUM})|(#\s*\w+)|([A-Za-z_]\w*)`, kw: set(KW.c), b: set(KW.cB) },
    js: { re: String.raw`(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60)|(${NUM})|(@\w+)|([A-Za-z_$][\w$]*)`, kw: set(KW.js), b: set(KW.jsB) },
    sql: { re: String.raw`(--.*$|\/\*[\s\S]*?\*\/)|('(?:''|[^'])*')|(${NUM})|(@\w+)|([A-Za-z_]\w*)`, kw: set(KW.sql, true), b: set(KW.sqlB, true), ci: true },
    ps: { re: String.raw`(#.*$|<#[\s\S]*?#>)|("(?:\x60.|[^"\x60])*"|'[^']*')|(${NUM})|(\$[\w:]+)|([A-Za-z_][\w-]*)`, kw: set(KW.ps, true), b: set(KW.psB, true), ci: true },
  };
  const ALIAS = {
    bash: "bash", sh: "bash", shell: "bash", zsh: "bash", console: "bash", terminal: "bash",
    python: "python", py: "python", python3: "python",
    c: "c", cpp: "c", "c++": "c", h: "c", hpp: "c", java: "c", cs: "c", csharp: "c",
    js: "js", javascript: "js", ts: "js", typescript: "js", json: "js",
    sql: "sql", mysql: "sql", postgres: "sql",
    ps: "ps", powershell: "ps", ps1: "ps", pwsh: "ps",
  };

  function highlight(code, lang) {
    const def = LANGS[ALIAS[lang]];
    if (!def) return esc(code);
    const re = new RegExp(def.re, "gm");
    let out = "", last = 0, m, guard = 0;
    while ((m = re.exec(code)) && guard++ < 50000) {
      if (m[0] === "") { re.lastIndex++; continue; }
      out += esc(code.slice(last, m.index));
      if (m[1]) out += '<span class="tk-c">' + esc(m[1]) + "</span>";
      else if (m[2]) out += '<span class="tk-s">' + esc(m[2]) + "</span>";
      else if (m[3]) out += '<span class="tk-n">' + esc(m[3]) + "</span>";
      else if (m[4]) out += '<span class="tk-p">' + esc(m[4]) + "</span>";
      else {
        const w = def.ci ? m[5].toLowerCase() : m[5];
        if (def.kw.has(w)) out += '<span class="tk-k">' + esc(m[5]) + "</span>";
        else if (def.b.has(w)) out += '<span class="tk-b">' + esc(m[5]) + "</span>";
        else out += esc(m[5]);
      }
      last = re.lastIndex;
    }
    return out + esc(code.slice(last));
  }

  /* ---------------- Elementos en línea ---------------- */
  function inline(src) {
    const store = [];
    const keep = (html) => "\u0000" + (store.push(html) - 1) + "\u0000";
    let s = String(src).replace(/\u0000/g, "");

    // Escapes con barra invertida: \* \_ \# ...
    s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~=>])/g, (_, c) => keep(esc(c)));
    // Código en línea
    s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, t, c) => keep("<code>" + esc(c.trim()) + "</code>"));
    // Imágenes
    s = s.replace(/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?(?:\s+"([^"]*)")?\s*\)/g, (_, alt, url, title) => {
      const u = safeUrl(url, true);
      if (!u) return keep(esc(alt));
      return keep('<img src="' + escAttr(u) + '" alt="' + escAttr(alt) + '"' + (title ? ' title="' + escAttr(title) + '"' : "") + ' loading="lazy" decoding="async">');
    });
    // Enlaces
    s = s.replace(/\[((?:[^\[\]]|\[[^\]]*\])+)\]\(\s*<?([^\s)>]+)>?(?:\s+"([^"]*)")?\s*\)/g, (_, text, url, title) => keep(link(url, inline(text), title)));
    // Autoenlaces <https://...>
    s = s.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/g, (_, url) => keep(link(url, esc(url))));
    // URLs sueltas
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>()]+[^\s<>().,:;!?'"])/g, (_, pre, url) => pre + keep(link(url, esc(url))));

    // Escapar todo lo demás
    s = esc(s);

    // Énfasis
    s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, "$1<strong>$2</strong>");
    s = s.replace(/(^|[^*\w])\*(?=[^\s*])([^*]*?[^\s*])\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/(^|[^\w])_(?=[^\s_])([^_]*?[^\s_])_(?!\w)/g, "$1<em>$2</em>");
    s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, "<del>$1</del>");
    s = s.replace(/==(?=\S)([^=]*?\S)==/g, "<mark>$1</mark>");
    // Saltos de línea forzados
    s = s.replace(/(?: {2,}|\\)\n/g, "<br>\n");

    // Restaurar
    for (let i = 0; i < 5 && s.includes("\u0000"); i++) {
      s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => store[+n] ?? "");
    }
    return s;
  }

  function link(url, innerHtml, title) {
    const u = safeUrl(url, false);
    if (!u) return innerHtml;
    const external = /^(https?:)?\/\//i.test(u);
    const attrs = ['href="' + escAttr(u) + '"'];
    if (title) attrs.push('title="' + escAttr(title) + '"');
    if (external) attrs.push('class="ext" target="_blank" rel="noopener noreferrer nofollow"');
    else if (/^#[^/]/.test(u)) attrs.push('data-anchor="' + escAttr(u.slice(1)) + '"');
    return "<a " + attrs.join(" ") + ">" + innerHtml + "</a>";
  }

  /* ---------------- Bloques ---------------- */
  const RE = {
    fence: /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/,
    heading: /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/,
    hr: /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/,
    quote: /^ {0,3}>/,
    list: /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/,
    qa: /^:::\s*(\w+)?\s*(.*)$/,
  };
  RE.tableSep = { test: (l) => {
    if (typeof l !== "string" || !l.includes("|") || !l.includes("-")) return false;
    let t = l.trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|")) t = t.slice(0, -1);
    return t.split("|").every((c) => /^\s*:?-+:?\s*$/.test(c));
  } };
  const CALLOUTS = { NOTE: "Nota", TIP: "Consejo", IMPORTANT: "Importante", WARNING: "Advertencia", CAUTION: "Precaución", DANGER: "Peligro", INFO: "Info" };

  function isBlockStart(line, next) {
    return RE.fence.test(line) || RE.heading.test(line) || RE.hr.test(line) || RE.quote.test(line) ||
      RE.list.test(line) || /^:::/.test(line) || (line.includes("|") && next !== undefined && RE.tableSep.test(next));
  }

  function splitRow(row) {
    let r = row.trim();
    if (r.startsWith("|")) r = r.slice(1);
    if (r.endsWith("|") && !r.endsWith("\\|")) r = r.slice(0, -1);
    const cells = []; let cur = "";
    for (let i = 0; i < r.length; i++) {
      if (r[i] === "\\" && r[i + 1] === "|") { cur += "\\|"; i++; continue; }
      if (r[i] === "|") { cells.push(cur.trim()); cur = ""; continue; }
      cur += r[i];
    }
    cells.push(cur.trim());
    return cells;
  }

  function renderBlocks(lines, ctx) {
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*$/.test(line)) { i++; continue; }
      let m;

      // Bloque de código
      if ((m = RE.fence.exec(line))) {
        const fence = m[1], lang = (m[2] || "").toLowerCase();
        const body = []; i++;
        const isClose = (l) => {
          const t = l.trim();
          return t.length >= fence.length && t.split("").every((ch) => ch === fence[0]);
        };
        while (i < lines.length && !isClose(lines[i])) { body.push(lines[i]); i++; }
        i++;
        const code = body.join("\n");
        const label = lang ? esc(lang) : "texto";
        out.push(
          '<div class="codeblock"><div class="codeblock-head"><span>' + label + '</span>' +
          '<button class="copy-btn" type="button" data-copy>copiar</button></div>' +
          "<pre><code>" + highlight(code, lang) + "</code></pre></div>"
        );
        continue;
      }

      // Pregunta / respuesta plegable  ::: pregunta ¿...?
      if ((m = RE.qa.exec(line)) && line.trim() !== ":::") {
        const kind = (m[1] || "detalle").toLowerCase();
        const title = m[2] || (kind === "pregunta" ? "Pregunta" : "Ver más");
        const body = []; i++;
        let depth = 0;
        while (i < lines.length) {
          const t = lines[i].trim();
          if (/^:::\s*\S/.test(t)) depth++;
          else if (t === ":::") { if (depth === 0) break; depth--; }
          body.push(lines[i]); i++;
        }
        i++;
        const hint = kind === "pregunta" ? '<span class="hint">ver respuesta</span>' : '<span class="hint">mostrar</span>';
        out.push('<details class="qa"><summary><span>' + inline(title) + "</span>" + hint + '</summary><div class="qa-body">' + renderBlocks(body, { ...ctx, nested: true }) + "</div></details>");
        continue;
      }

      // Encabezados
      if ((m = RE.heading.exec(line))) {
        const level = m[1].length;
        const text = m[2];
        const plain = text.replace(/[`*_~=\[\]]/g, "").replace(/\(.*?\)/g, "");
        let id = slugify(plain);
        if (ctx.ids[id]) id += "-" + ++ctx.ids[id]; else ctx.ids[id] = 1;
        if (!ctx.nested && (level === 2 || level === 3)) ctx.toc.push({ id, level, text: plain.trim() });
        out.push("<h" + level + ' id="' + escAttr(id) + '">' + inline(text) + "</h" + level + ">");
        i++; continue;
      }

      // Línea horizontal
      if (RE.hr.test(line)) { out.push("<hr>"); i++; continue; }

      // Cita / callout
      if (RE.quote.test(line)) {
        const body = [];
        while (i < lines.length && RE.quote.test(lines[i])) { body.push(lines[i].replace(/^ {0,3}> ?/, "")); i++; }
        const cm = /^\s*\[!(\w+)\]\s*(.*)$/.exec(body[0] || "");
        if (cm && CALLOUTS[cm[1].toUpperCase()]) {
          const type = cm[1].toUpperCase();
          const title = cm[2] ? inline(cm[2]) : CALLOUTS[type];
          out.push('<blockquote class="callout c-' + type.toLowerCase() + '"><span class="callout-title">' + title + "</span>" + renderBlocks(body.slice(1), { ...ctx, nested: true }) + "</blockquote>");
        } else {
          out.push("<blockquote>" + renderBlocks(body, { ...ctx, nested: true }) + "</blockquote>");
        }
        continue;
      }

      // Tabla
      if (line.includes("|") && i + 1 < lines.length && RE.tableSep.test(lines[i + 1])) {
        const head = splitRow(line);
        const aligns = splitRow(lines[i + 1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : ""));
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") { rows.push(splitRow(lines[i])); i++; }
        const al = (k) => (aligns[k] ? ' class="al-' + aligns[k] + '"' : "");
        let html = '<div class="table-wrap"><table><thead><tr>' + head.map((c, k) => "<th" + al(k) + ">" + inline(c) + "</th>").join("") + "</tr></thead><tbody>";
        for (const r of rows) html += "<tr>" + head.map((_, k) => "<td" + al(k) + ">" + inline(r[k] || "") + "</td>").join("") + "</tr>";
        out.push(html + "</tbody></table></div>");
        continue;
      }

      // Listas
      if (RE.list.test(line)) {
        const res = parseList(lines, i, ctx);
        out.push(res.html); i = res.next; continue;
      }

      // Párrafo
      const para = [line]; i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !isBlockStart(lines[i], lines[i + 1])) { para.push(lines[i]); i++; }
      const text = para.map((l) => l.replace(/^\s+/, "")).join("\n");
      const onlyImg = /^!\[([^\]]*)\]\([^)]*\)$/.exec(text.trim());
      if (onlyImg) {
        const img = inline(text.trim());
        out.push(img.startsWith("<img") ? "<figure>" + img + (onlyImg[1] ? "<figcaption>" + esc(onlyImg[1]) + "</figcaption>" : "") + "</figure>" : "<p>" + img + "</p>");
      } else {
        out.push("<p>" + inline(text) + "</p>");
      }
    }
    return out.join("\n");
  }

  function parseList(lines, start, ctx) {
    const first = RE.list.exec(lines[start]);
    const baseIndent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const startNum = ordered ? parseInt(first[2], 10) : 1;
    const items = [];
    let i = start;

    while (i < lines.length) {
      const m = RE.list.exec(lines[i]);
      if (!m || m[1].length !== baseIndent || /\d/.test(m[2]) !== ordered) break;
      const contentIndent = baseIndent + m[2].length + 1;
      const body = [m[3]];
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (/^\s*$/.test(l)) {
          // Línea en blanco: sigue solo si la próxima está indentada
          const nx = lines[i + 1];
          if (nx !== undefined && /^\s*$/.test(nx) === false && (nx.match(/^\s*/)[0].length > baseIndent)) { body.push(""); i++; continue; }
          break;
        }
        const ind = l.match(/^\s*/)[0].length;
        if (ind > baseIndent) { body.push(l.slice(Math.min(ind, contentIndent))); i++; continue; }
        if (RE.list.test(l)) break;
        if (isBlockStart(l, lines[i + 1])) break;
        body.push(l.trim()); i++; // continuación perezosa
      }
      items.push(body);
    }

    const lis = items.map((body) => {
      let firstLine = body[0];
      let cls = "", box = "";
      const task = /^\[([ xX])\]\s+(.*)$/.exec(firstLine);
      if (task) {
        cls = ' class="task"';
        box = '<input type="checkbox" disabled' + (task[1] !== " " ? " checked" : "") + ' aria-hidden="true">';
        firstLine = task[2];
      }
      // Separa el texto inicial de los sub-bloques
      const textLines = [firstLine];
      let k = 1;
      while (k < body.length && body[k] !== "" && !isBlockStart(body[k], body[k + 1])) { textLines.push(body[k].trim()); k++; }
      const rest = body.slice(k);
      const restHtml = rest.some((l) => l.trim() !== "") ? renderBlocks(rest, { ...ctx, nested: true }) : "";
      return "<li" + cls + ">" + box + inline(textLines.join("\n")) + restHtml + "</li>";
    });

    const tag = ordered ? "ol" : "ul";
    const startAttr = ordered && startNum !== 1 && Number.isFinite(startNum) ? ' start="' + startNum + '"' : "";
    return { html: "<" + tag + startAttr + ">" + lis.join("") + "</" + tag + ">", next: i };
  }

  /** Convierte markdown a HTML seguro. Devuelve { html, toc }. */
  function render(md) {
    const text = String(md || "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/\u0000/g, "");
    const ctx = { toc: [], ids: Object.create(null), nested: false };
    const html = renderBlocks(text.split("\n"), ctx);
    return { html, toc: ctx.toc };
  }

  /** Separa el bloque de metadatos (--- ... ---) del cuerpo. */
  function stripFrontMatter(md) {
    const t = String(md || "").replace(/^\uFEFF/, "");
    const m = /^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/.exec(t.replace(/\r\n?/g, "\n"));
    return m ? t.replace(/\r\n?/g, "\n").slice(m[0].length) : t;
  }

  window.JMD = Object.freeze({ render, stripFrontMatter, escape: esc, escapeAttr: escAttr, safeUrl, slugify });
})();
