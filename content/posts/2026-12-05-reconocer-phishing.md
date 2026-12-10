---
titulo: Cómo reconocer un mensaje de phishing
fecha: 2026-12-05
tipo: seguridad
etiquetas: [phishing, ingeniería social, básico]
descripcion: Las señales que delatan un correo o mensaje falso, explicadas con ejemplos y una lista para revisar antes de hacer clic.
---

El **phishing** es un engaño: alguien se hace pasar por una empresa o persona de confianza para que entregues tus datos o instales algo malicioso.

## Las 5 señales de alerta

1. **Urgencia o miedo** — «Tu cuenta será bloqueada en 24 horas».
2. **Remitente extraño** — el nombre dice "Banco", pero el correo es `soporte@banco-seguro-verificacion.xyz`.
3. **Enlaces que no coinciden** — el texto dice una cosa y el enlace lleva a otra.
4. **Te piden datos sensibles** — contraseñas, códigos, número de tarjeta.
5. **Errores y saludos genéricos** — «Estimado cliente», faltas de ortografía.

## Revisa el enlace antes de hacer clic

Fíjate en el **dominio real**, que es lo que está justo antes de la primera `/`:

```text
https://www.mibanco.com.pe/login          → dominio: mibanco.com.pe   ✓
https://mibanco.com.pe.login-seguro.io/   → dominio: login-seguro.io  ✗
https://rnibanco.com.pe/                  → "rn" imitando "m"        ✗
```

> [!DANGER] Si ya hiciste clic
> 1. No escribas nada en la página.
> 2. Si ya pusiste tu contraseña, **cámbiala de inmediato** desde el sitio oficial.
> 3. Activa 2FA y avisa a tu banco si diste datos financieros.

## Regla de oro

==Si dudas, no hagas clic.== Entra tú mismo al sitio oficial escribiendo la dirección o usando la app.
