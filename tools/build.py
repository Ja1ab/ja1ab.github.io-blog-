#!/usr/bin/env python3
"""
Genera content/index.json (y feed.xml) a partir de los archivos .md.

Uso local:
    python3 tools/build.py              # actualiza content/index.json
    python3 tools/build.py --check      # solo revisa errores, no escribe nada

En GitHub Actions se ejecuta automáticamente con --out _site.
Solo usa la biblioteca estándar de Python.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
POSTS_DIR = CONTENT / "posts"
APUNTES_DIR = CONTENT / "apuntes"

TIPOS = {"seguridad", "nota", "mensaje", "reflexion", "foto"}
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,119}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
IMG_RE = re.compile(r"!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif"}

# Archivos y carpetas que se publican en la web (todo lo demás se queda fuera).
PUBLIC = ["index.html", "404.html", "robots.txt", "assets", "content", "feed.xml"]

warnings: list[str] = []


def warn(msg: str) -> None:
    warnings.append(msg)
    print(f"  ⚠  {msg}")


def slugify(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9\s-]", "", t)
    t = re.sub(r"[\s_-]+", "-", t).strip("-")
    return t[:100] or "sin-titulo"


def parse_front_matter(text: str) -> tuple[dict, str]:
    """Lee un bloque --- clave: valor --- muy simple (sin YAML ejecutable)."""
    text = text.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")
    meta: dict = {}
    if not text.startswith("---\n"):
        return meta, text
    end = text.find("\n---", 4)
    if end == -1:
        return meta, text
    block = text[4:end]
    body = text[end + 4:].lstrip("\n")
    for raw in block.split("\n"):
        line = raw.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, val = line.split(":", 1)
        key = key.strip().lower()
        val = val.strip()
        if val.startswith("[") and val.endswith("]"):
            items = [v.strip().strip("\"'") for v in val[1:-1].split(",")]
            meta[key] = [i for i in items if i]
        else:
            if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
                val = val[1:-1]
            meta[key] = val
    return meta, body


def as_list(v) -> list[str]:
    if isinstance(v, list):
        return [str(x).strip()[:60] for x in v if str(x).strip()][:20]
    if isinstance(v, str) and v.strip():
        return [x.strip()[:60] for x in v.split(",") if x.strip()][:20]
    return []


def plain_text(md: str) -> str:
    t = re.sub(r"```.*?```", " ", md, flags=re.S)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", t)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"[#>*_`~=|\-]+", " ", t)
    t = re.sub(r":::\s*\w*", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def norm_search(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")[:8000]


def is_true(v) -> bool:
    return str(v).strip().lower() in {"true", "si", "sí", "yes", "1"}


def check_image(src: str, origen: str) -> str | None:
    """Valida rutas de imágenes: solo locales (assets/...) o https."""
    s = src.strip()
    if s.lower().startswith("https://"):
        return s
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", s) or s.startswith("//"):
        warn(f"{origen}: imagen con esquema no permitido ignorada → {s}")
        return None
    if ".." in s or s.startswith("/"):
        warn(f"{origen}: usa rutas relativas tipo assets/img/foto.jpg (no '..' ni '/') → {s}")
        return None
    path = ROOT / s
    if not path.is_file():
        warn(f"{origen}: no existe la imagen {s}")
    elif path.suffix.lower() not in IMG_EXT:
        warn(f"{origen}: extensión de imagen poco común {s}")
    return s


def read_entry(path: Path, kind: str) -> dict | None:
    rel = path.relative_to(ROOT).as_posix()
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        warn(f"{rel}: el archivo debe estar guardado en UTF-8")
        return None
    meta, body = parse_front_matter(text)

    if is_true(meta.get("borrador", "false")):
        print(f"  ·  {rel} (borrador, no se publica)")
        return None

    stem = path.stem
    slug = slugify(re.sub(r"^\d{4}-\d{2}-\d{2}-", "", stem))
    if not SLUG_RE.match(slug):
        warn(f"{rel}: nombre de archivo no válido")
        return None
    if not re.match(r"^content/[a-z0-9][a-z0-9/_-]*\.md$", rel):
        warn(f"{rel}: usa solo minúsculas, números y guiones en el nombre del archivo (sin espacios ni tildes)")
        return None

    titulo = str(meta.get("titulo") or meta.get("title") or stem).strip()[:200]
    fecha = str(meta.get("fecha") or meta.get("date") or "").strip()
    if not DATE_RE.match(fecha):
        m = re.match(r"^(\d{4}-\d{2}-\d{2})-", stem)
        fecha = m.group(1) if m else dt.date.today().isoformat()
        if not m:
            warn(f"{rel}: falta 'fecha: AAAA-MM-DD' (se usó la de hoy)")
    else:
        try:
            dt.date.fromisoformat(fecha)
        except ValueError:
            warn(f"{rel}: fecha inválida {fecha}")
            fecha = dt.date.today().isoformat()

    words = len(plain_text(body).split())
    entry = {
        "slug": slug,
        "titulo": titulo,
        "fecha": fecha,
        "etiquetas": as_list(meta.get("etiquetas") or meta.get("tags")),
        "descripcion": str(meta.get("descripcion") or meta.get("description") or "").strip()[:400],
        "archivo": rel,
        "minutos": max(1, round(words / 200)),
        "texto": norm_search(titulo + " " + plain_text(body)),
    }
    if not entry["descripcion"]:
        entry["descripcion"] = plain_text(body)[:180].rsplit(" ", 1)[0] + "…" if words > 30 else plain_text(body)[:180]

    portada = str(meta.get("portada") or meta.get("cover") or "").strip()
    if portada:
        ok = check_image(portada, rel)
        if ok:
            entry["portada"] = ok

    images = []
    for alt, src in IMG_RE.findall(body):
        ok = check_image(src, rel)
        if ok:
            images.append({"src": ok, "alt": alt.strip()[:200], "slug": slug})

    if kind == "post":
        tipo = slugify(str(meta.get("tipo") or "nota")).replace("-", "")
        if tipo not in TIPOS:
            warn(f"{rel}: tipo '{tipo}' desconocido; usa uno de {sorted(TIPOS)} (se usó 'nota')")
            tipo = "nota"
        entry["tipo"] = tipo
    else:
        materia = str(meta.get("materia") or path.parent.name).strip()[:80]
        entry["materia"] = materia if materia != "apuntes" else "general"
        entry["materia_slug"] = slugify(path.parent.name if path.parent != APUNTES_DIR else entry["materia"])
        try:
            entry["orden"] = int(str(meta.get("orden", "999")).strip())
        except ValueError:
            entry["orden"] = 999

    return {"entry": entry, "images": images, "portada": entry.get("portada")}


def build_index() -> dict:
    config_path = CONTENT / "config.json"
    try:
        site = json.loads(config_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        print(f"✗ content/config.json no es válido: {e}")
        sys.exit(1)

    posts, apuntes, galeria = [], [], []
    seen: dict[str, str] = {}

    for path in sorted(POSTS_DIR.glob("*.md")):
        r = read_entry(path, "post")
        if not r:
            continue
        e = r["entry"]
        if e["slug"] in seen:
            warn(f"{e['archivo']}: el nombre '{e['slug']}' ya existe en {seen[e['slug']]}")
            continue
        seen[e["slug"]] = e["archivo"]
        posts.append(e)
        if r["portada"]:
            galeria.append({"src": r["portada"], "alt": e["titulo"], "slug": e["slug"], "fecha": e["fecha"]})
        for img in r["images"]:
            if img["src"] != r["portada"]:
                galeria.append({**img, "fecha": e["fecha"]})

    materias_meta = site.pop("materias", {}) if isinstance(site.get("materias"), dict) else {}
    for path in sorted(APUNTES_DIR.rglob("*.md")):
        r = read_entry(path, "apunte")
        if not r:
            continue
        e = r["entry"]
        if e["slug"] in seen:
            warn(f"{e['archivo']}: el nombre '{e['slug']}' ya existe en {seen[e['slug']]}")
            continue
        seen[e["slug"]] = e["archivo"]
        apuntes.append(e)

    posts.sort(key=lambda p: (p["fecha"], p["slug"]), reverse=True)
    apuntes.sort(key=lambda a: (a["materia_slug"], a["orden"], a["titulo"].lower()))
    galeria.sort(key=lambda g: g["fecha"], reverse=True)
    for g in galeria:
        g.pop("fecha", None)

    materias = []
    for ms in dict.fromkeys(a["materia_slug"] for a in apuntes):
        info = materias_meta.get(ms, {}) if isinstance(materias_meta.get(ms), dict) else {}
        nombre = info.get("nombre") or next(a["materia"] for a in apuntes if a["materia_slug"] == ms)
        materias.append({"slug": ms, "nombre": str(nombre)[:80], "descripcion": str(info.get("descripcion", ""))[:300]})

    return {
        "generado": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "site": site,
        "posts": posts,
        "apuntes": apuntes,
        "materias": materias,
        "galeria": galeria,
        "paginas": {"sobre-mi": "content/sobre-mi.md"} if (CONTENT / "sobre-mi.md").is_file() else {},
    }


def build_feed(index: dict, base_url: str) -> str:
    base = base_url.rstrip("/") + "/"
    site = index["site"]
    items = []
    for p in index["posts"][:30]:
        d = dt.datetime.fromisoformat(p["fecha"]).replace(tzinfo=dt.timezone.utc)
        link = f"{base}#/post/{p['slug']}"
        items.append(
            "    <item>\n"
            f"      <title>{xml_escape(p['titulo'])}</title>\n"
            f"      <link>{xml_escape(link)}</link>\n"
            f"      <guid isPermaLink=\"false\">{xml_escape(p['slug'])}</guid>\n"
            f"      <pubDate>{d.strftime('%a, %d %b %Y 00:00:00 +0000')}</pubDate>\n"
            f"      <category>{xml_escape(p['tipo'])}</category>\n"
            f"      <description>{xml_escape(p['descripcion'])}</description>\n"
            "    </item>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0">\n  <channel>\n'
        f"    <title>{xml_escape(str(site.get('titulo', 'Blog')))}</title>\n"
        f"    <link>{xml_escape(base)}</link>\n"
        f"    <description>{xml_escape(str(site.get('lema', '')))}</description>\n"
        "    <language>es</language>\n"
        + "\n".join(items) + "\n  </channel>\n</rss>\n"
    )


def main() -> None:
    ap = argparse.ArgumentParser(description="Genera el índice del blog")
    ap.add_argument("--out", help="carpeta de salida con el sitio listo para publicar (ej. _site)")
    ap.add_argument("--base-path", default="", help="ruta base del sitio (la da GitHub Pages)")
    ap.add_argument("--base-url", default="", help="URL completa del sitio (para el RSS)")
    ap.add_argument("--check", action="store_true", help="solo revisar, no escribir")
    args = ap.parse_args()

    print("» Leyendo contenido…")
    index = build_index()
    print(f"✓ {len(index['posts'])} publicaciones · {len(index['apuntes'])} apuntes · {len(index['galeria'])} imágenes")

    if args.check:
        print("✓ Revisión terminada" + (f" con {len(warnings)} aviso(s)" if warnings else " sin avisos"))
        return

    data = json.dumps(index, ensure_ascii=False, separators=(",", ":"))
    (CONTENT / "index.json").write_text(data, encoding="utf-8")
    print("✓ content/index.json actualizado")

    base_url = args.base_url or str(index["site"].get("url", "")).strip()
    if base_url.startswith("https://"):
        (ROOT / "feed.xml").write_text(build_feed(index, base_url), encoding="utf-8")
        print("✓ feed.xml generado")

    if args.out:
        out = (ROOT / args.out).resolve()
        if ROOT not in out.parents:
            print("✗ --out debe estar dentro del repositorio")
            sys.exit(1)
        if out.exists():
            shutil.rmtree(out)
        out.mkdir(parents=True)
        for name in PUBLIC:
            src = ROOT / name
            if src.is_dir():
                shutil.copytree(src, out / name, ignore=shutil.ignore_patterns(".*", "*.py", "*.sh"))
            elif src.is_file():
                shutil.copy2(src, out / name)
        base = args.base_path.rstrip("/") + "/"
        if not re.match(r"^/[A-Za-z0-9._~/-]*$", base):
            base = "/"
        p404 = out / "404.html"
        if p404.is_file():
            p404.write_text(p404.read_text(encoding="utf-8").replace('<base href="./">', f'<base href="{base}">'), encoding="utf-8")
        print(f"✓ Sitio listo en {out.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
