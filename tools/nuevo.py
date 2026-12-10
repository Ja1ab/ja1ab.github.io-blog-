#!/usr/bin/env python3
"""
Crea una publicación o un apunte nuevo con la plantilla lista.

Ejemplos:
    python3 tools/nuevo.py post "Cómo usar 2FA" --tipo seguridad
    python3 tools/nuevo.py post "Un día productivo" --tipo reflexion
    python3 tools/nuevo.py apunte "Subredes y máscaras" --materia redes

Tipos de post: seguridad, nota, mensaje, reflexion, foto
"""
import argparse
import datetime as dt
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIPOS = ["seguridad", "nota", "mensaje", "reflexion", "foto"]


def slugify(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9\s-]", "", t)
    return re.sub(r"[\s_-]+", "-", t).strip("-")[:80] or "sin-titulo"


def main() -> None:
    ap = argparse.ArgumentParser(description="Crear contenido nuevo para el blog")
    ap.add_argument("clase", choices=["post", "apunte"], help="post o apunte")
    ap.add_argument("titulo", help="título entre comillas")
    ap.add_argument("--tipo", default="nota", choices=TIPOS, help="tipo de post")
    ap.add_argument("--materia", default="general", help="materia del apunte (ej. redes)")
    args = ap.parse_args()

    hoy = dt.date.today().isoformat()
    slug = slugify(args.titulo)
    titulo = args.titulo.replace('"', "'")

    if args.clase == "post":
        path = ROOT / "content" / "posts" / f"{hoy}-{slug}.md"
        portada = "portada: assets/img/NOMBRE-DE-TU-FOTO.jpg\n" if args.tipo == "foto" else ""
        cabecera = (
            f"---\ntitulo: {titulo}\nfecha: {hoy}\ntipo: {args.tipo}\n"
            f"etiquetas: [etiqueta1, etiqueta2]\n{portada}"
            f"descripcion: Una frase corta que resume la publicación.\nborrador: false\n---\n\n"
        )
        cuerpo = "Escribe aquí tu publicación.\n\n## Un subtítulo\n\nTexto con **negrita**, *cursiva* y `código`.\n"
    else:
        materia_slug = slugify(args.materia)
        path = ROOT / "content" / "apuntes" / materia_slug / f"{slug}.md"
        cabecera = (
            f"---\ntitulo: {titulo}\nfecha: {hoy}\nmateria: {args.materia.strip().title()}\norden: 99\n"
            f"etiquetas: [tema1, tema2]\ndescripcion: De qué trata este apunte.\n---\n\n"
        )
        cuerpo = (
            "Introducción breve del tema.\n\n## Concepto 1\n\nExplicación.\n\n"
            "> [!TIP]\n> Un truco para recordarlo.\n\n## Repaso\n\n"
            "::: pregunta ¿Pregunta de repaso?\nRespuesta (se muestra al hacer clic).\n:::\n"
        )

    if path.exists():
        print(f"✗ Ya existe: {path.relative_to(ROOT)}")
        sys.exit(1)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(cabecera + cuerpo, encoding="utf-8")
    print(f"✓ Creado: {path.relative_to(ROOT)}")
    print("  Edítalo y luego ejecuta: python3 tools/build.py")


if __name__ == "__main__":
    main()
