---
titulo: El modelo OSI en 7 capas
fecha: 2026-12-02
materia: Redes
orden: 1
etiquetas: [osi, tcp/ip, fundamentos]
descripcion: Las 7 capas del modelo OSI, qué hace cada una, ejemplos de protocolos y preguntas de repaso.
---

El **modelo OSI** (Open Systems Interconnection) divide la comunicación en red en **7 capas**. Cada capa ofrece servicios a la de arriba y usa los de la de abajo.

> [!TIP] Truco para memorizar (de abajo hacia arriba)
> **F**ísica · **E**nlace · **R**ed · **T**ransporte · **S**esión · **P**resentación · **A**plicación
>
> → "**F**elipe **E**s **R**ápido **T**rabajando **S**in **P**erder **Á**nimo"

## Las capas

| # | Capa | Unidad de datos | Ejemplos |
|:-:|---|---|---|
| 7 | Aplicación | Datos | HTTP, DNS, SMTP, SSH |
| 6 | Presentación | Datos | TLS, cifrado, codificación (UTF-8) |
| 5 | Sesión | Datos | Establecer y mantener sesiones |
| 4 | Transporte | Segmento | ==TCP==, ==UDP== |
| 3 | Red | Paquete | IP, ICMP, routers |
| 2 | Enlace de datos | Trama | Ethernet, MAC, switches |
| 1 | Física | Bits | Cables, WiFi, fibra |

## Ideas clave

### TCP vs UDP

- **TCP**: orientado a conexión, confiable, ordena los datos. Usa el *three-way handshake* (`SYN → SYN-ACK → ACK`).
- **UDP**: sin conexión, más rápido, no garantiza entrega. Ideal para streaming, juegos y DNS.

### Encapsulamiento

Al enviar, cada capa **añade su cabecera** a los datos de la capa superior. Al recibir, cada capa la **quita**. Es como meter una carta en sobres, uno dentro de otro.

### Relación con TCP/IP

El modelo que realmente usa internet es **TCP/IP**, de 4 capas: *Acceso a red* (1-2), *Internet* (3), *Transporte* (4) y *Aplicación* (5-7).

## Relación con la seguridad

- Capa 2: ataques de **ARP spoofing**.
- Capa 3: **IP spoofing**, escaneos con ICMP.
- Capa 4: **SYN flood** (DoS), escaneo de puertos.
- Capa 7: **phishing**, inyección SQL, XSS.

## Preguntas de repaso

::: pregunta ¿En qué capa trabajan los routers?
En la **capa 3 (Red)**. Encaminan paquetes usando direcciones **IP**.
:::

::: pregunta ¿Y los switches?
En la **capa 2 (Enlace de datos)**. Reenvían tramas usando direcciones **MAC**.
:::

::: pregunta ¿Por qué DNS suele usar UDP?
Porque las consultas son **pequeñas y rápidas**; no compensa el costo de establecer una conexión TCP. (Usa TCP para respuestas grandes o transferencias de zona.)
:::

::: pregunta ¿Qué tres mensajes forman el three-way handshake?
`SYN`, `SYN-ACK` y `ACK`.
:::
