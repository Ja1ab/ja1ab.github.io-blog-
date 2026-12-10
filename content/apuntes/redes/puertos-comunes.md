---
titulo: Puertos comunes que debes conocer
fecha: 2026-12-04
materia: Redes
orden: 2
etiquetas: [puertos, servicios]
descripcion: Tabla de puertos y servicios más usados, con notas de seguridad.
---

Un **puerto** identifica a qué servicio va dirigido el tráfico dentro de una máquina. Van del `0` al `65535`; los **0–1023** son los "bien conocidos".

| Puerto | Protocolo | Servicio | Nota de seguridad |
|---:|---|---|---|
| 20/21 | TCP | FTP | Envía credenciales **sin cifrar**. Preferir SFTP. |
| 22 | TCP | SSH | Usar llaves en lugar de contraseñas. |
| 23 | TCP | Telnet | Inseguro: todo viaja en texto plano. |
| 25 | TCP | SMTP | Envío de correo. |
| 53 | UDP/TCP | DNS | Resolución de nombres. |
| 80 | TCP | HTTP | Sin cifrar. |
| 443 | TCP | HTTPS | HTTP sobre TLS. |
| 445 | TCP | SMB | Compartir archivos en Windows. No exponer a internet. |
| 3306 | TCP | MySQL | Base de datos. Nunca abierta al público. |
| 3389 | TCP | RDP | Escritorio remoto. Objetivo frecuente de ataques. |

## Ver puertos abiertos en tu máquina

```bash
ss -tulpn
```

- `t` TCP · `u` UDP · `l` escuchando · `p` proceso · `n` sin resolver nombres

> [!NOTE]
> Escanear redes **ajenas** sin permiso puede ser ilegal. Practica solo en tu propia red o en laboratorios autorizados.

::: pregunta ¿Qué puerto usa HTTPS?
El **443/TCP**.
:::

::: pregunta ¿Por qué Telnet se considera inseguro?
Porque transmite todo, incluidas las contraseñas, **en texto plano**. Cualquiera que capture el tráfico puede leerlo. Se reemplaza por **SSH (22)**.
:::
