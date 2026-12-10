---
titulo: Mi espacio de trabajo
fecha: 2026-12-01
tipo: foto
etiquetas: [setup, linux]
portada: assets/img/espacio-de-trabajo.svg
descripcion: Una foto de mi entorno y un consejo importante antes de subir cualquier imagen a internet.
---

Así se ve mi entorno de estudio: terminal, café y muchas pestañas abiertas.

Y ya que hablamos de fotos, un consejo:

> [!WARNING] Las fotos hablan más de lo que crees
> Las imágenes tomadas con el celular guardan **metadatos EXIF**: modelo del teléfono, fecha y a veces tu **ubicación GPS exacta**. Bórralos antes de publicar.

En Linux puedes limpiarlos así:

```bash
sudo apt install libimage-exiftool-perl
exiftool -all= -overwrite_original foto.jpg
```

![Escritorio con terminal abierta](assets/img/terminal-detalle.svg)

También revisa el **fondo** de la foto: documentos, pantallas con información, la ventana con vista a tu calle… todo eso es información.
