---
titulo: 6 comandos de Linux que uso todos los días
fecha: 2026-11-28
tipo: nota
etiquetas: [linux, terminal]
descripcion: Una nota corta con los comandos de terminal que más me ahorran tiempo.
---

Nota rápida para no olvidarlos:

```bash
history | grep ssh          # busca un comando que ya usaste
ss -tulpn                   # puertos abiertos y qué proceso los usa
du -sh * | sort -h          # qué carpetas ocupan más espacio
find . -name "*.log" -mtime -1   # archivos .log modificados hoy
chmod 600 archivo           # solo yo puedo leer y escribir
sudo apt update && sudo apt upgrade   # mantener todo al día
```

El que más recomiendo a quien empieza: `ss -tulpn`. Saber **qué está escuchando** en tu máquina es el primer paso para asegurarla.
