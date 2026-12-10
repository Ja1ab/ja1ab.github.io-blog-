---
titulo: La tríada CIA
fecha: 2026-11-30
materia: Ciberseguridad
orden: 1
etiquetas: [fundamentos, cia]
descripcion: Confidencialidad, Integridad y Disponibilidad — los tres pilares de la seguridad de la información.
---

La **tríada CIA** es el punto de partida de toda la seguridad de la información. Cualquier ataque o control se puede analizar según cuál de estos tres pilares afecta o protege.

## Confidencialidad

Que la información **solo la vean quienes deben verla**.

- Controles: cifrado, control de accesos, contraseñas, 2FA.
- Ataque típico: robo de datos, espionaje de tráfico.

## Integridad

Que la información **no sea modificada** sin autorización.

- Controles: *hashes* (SHA-256), firmas digitales, control de versiones.
- Ataque típico: alterar un archivo o una transacción.

```bash
sha256sum archivo.iso   # compara el resultado con el hash oficial
```

## Disponibilidad

Que la información y los sistemas **estén accesibles cuando se necesitan**.

- Controles: copias de seguridad, redundancia, protección anti-DDoS.
- Ataque típico: **ransomware**, ataques de denegación de servicio.

## Resumen

| Pilar | Pregunta clave | Ejemplo de control |
|---|---|---|
| Confidencialidad | ¿Quién puede verlo? | Cifrado |
| Integridad | ¿Fue modificado? | Hash / firma |
| Disponibilidad | ¿Puedo acceder ahora? | Backups |

## Repaso

::: pregunta Un ransomware cifra los archivos de una empresa. ¿Qué pilar afecta principalmente?
La **disponibilidad**: los datos siguen ahí, pero no se pueden usar. Si además los filtran, también afecta la **confidencialidad**.
:::

::: pregunta ¿Para qué sirve comparar el hash de un archivo descargado?
Para verificar su **integridad**: si el hash coincide con el oficial, el archivo no fue alterado.
:::
