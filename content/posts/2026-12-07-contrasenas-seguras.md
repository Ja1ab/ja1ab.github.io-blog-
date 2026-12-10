---
titulo: Contraseñas seguras sin volverte loco
fecha: 2026-12-07
tipo: seguridad
etiquetas: [contraseñas, 2fa, básico]
descripcion: Cómo crear y guardar contraseñas fuertes de verdad, y por qué la verificación en dos pasos importa más de lo que crees.
---

La mayoría de cuentas robadas no se "hackean" con técnicas de película: se entra con una **contraseña reutilizada** que se filtró en otro sitio. Vamos a cerrar esa puerta.

## 1. Longitud antes que complejidad

Una contraseña larga es mucho más difícil de adivinar que una corta "rara".

| Contraseña | Tipo | Resistencia aproximada |
|---|---|:-:|
| `P@ssw0rd!` | corta y predecible | muy baja |
| `Jaiab2026` | nombre + año | muy baja |
| `cafe-lluvia-tren-mango-azul` | frase de 5 palabras | alta |

> [!IMPORTANT]
> Usa **frases de contraseña**: 4 o 5 palabras al azar separadas por guiones. Son fáciles de recordar y difíciles de romper.

## 2. Una contraseña distinta para cada cuenta

Si usas la misma en todos lados, basta **una sola filtración** para perderlo todo. La solución realista es un **gestor de contraseñas** (por ejemplo, Bitwarden o KeePassXC):

- Solo recuerdas **una** contraseña maestra (larga).
- El gestor genera y guarda contraseñas únicas para todo lo demás.
- Te avisa si una contraseña es débil o está repetida.

## 3. Activa la verificación en dos pasos (2FA)

Aunque alguien consiga tu contraseña, sin el segundo factor no puede entrar.

1. **Llave física** (FIDO2 / passkeys) — la opción más segura.
2. **App autenticadora** (TOTP) — muy buena opción para la mayoría.
3. **SMS** — mejor que nada, pero vulnerable a clonación de SIM.

> [!WARNING] Nunca compartas tus códigos
> Ningún soporte técnico real te pedirá el código de 6 dígitos. Si alguien lo pide, **es una estafa**.

## Checklist rápido

- [x] Frase de contraseña larga para el correo principal
- [ ] Gestor de contraseñas instalado
- [ ] 2FA activado en correo, redes y banco
- [ ] Revisar mi correo en haveibeenpwned.com

Empieza por tu **correo electrónico**: es la llave que recupera todas tus demás cuentas.
