#!/usr/bin/env bash
# Borra los metadatos (EXIF, GPS, modelo de cámara…) de las imágenes del blog.
# Ejecútalo SIEMPRE antes de subir fotos nuevas:
#     bash tools/limpiar-fotos.sh
set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)/assets/img"

if ! command -v exiftool >/dev/null 2>&1; then
  echo "✗ Falta exiftool. Instálalo con:"
  echo "    sudo apt install libimage-exiftool-perl"
  exit 1
fi

echo "» Limpiando metadatos en $DIR …"
exiftool -overwrite_original -all= -tagsfromfile @ -Orientation -r \
  -ext jpg -ext jpeg -ext png -ext webp -ext heic -ext tif -ext tiff "$DIR" || true

echo "» Comprobando que no quede ubicación GPS…"
if exiftool -r -if '$GPSLatitude' -p '$FileName' "$DIR" 2>/dev/null | grep -q .; then
  echo "✗ Aún hay imágenes con GPS. Revísalas."
  exit 1
fi
echo "✓ Listo: imágenes sin metadatos."
