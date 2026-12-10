---
titulo: Punteros en C++ desde cero
fecha: 2026-11-26
materia: Programación
orden: 1
etiquetas: [c++, punteros, memoria]
descripcion: Qué es un puntero, cómo se declara, & y *, y errores comunes de memoria.
---

Un **puntero** es una variable que guarda la **dirección de memoria** de otra variable.

## Los dos operadores clave

- `&` → "dirección de": obtiene la dirección de una variable.
- `*` → "valor en": accede al valor guardado en esa dirección.

```cpp
#include <iostream>
using namespace std;

int main() {
    int edad = 20;
    int* p = &edad;      // p guarda la dirección de edad

    cout << edad << endl;   // 20
    cout << p << endl;      // 0x7ffd... (una dirección)
    cout << *p << endl;     // 20 (el valor en esa dirección)

    *p = 21;                // cambia edad a través del puntero
    cout << edad << endl;   // 21
    return 0;
}
```

## Memoria dinámica

```cpp
int* arr = new int[5];   // reserva memoria en el heap
// ... usar arr ...
delete[] arr;            // libérala SIEMPRE
arr = nullptr;           // evita un puntero colgante
```

> [!WARNING] Errores clásicos
> - **Fuga de memoria**: usar `new` sin su `delete`.
> - **Puntero colgante**: usar un puntero después de liberar la memoria.
> - **Desbordamiento de búfer**: escribir fuera del arreglo. Es la base de muchas vulnerabilidades reales.

En C++ moderno, preferir `std::vector` y punteros inteligentes (`std::unique_ptr`) que liberan la memoria solos.

## Repaso

::: pregunta Si `int x = 5; int* p = &x;`, ¿qué imprime `cout << *p;`?
Imprime **5**, el valor guardado en la dirección a la que apunta `p`.
:::

::: pregunta ¿Qué se debe hacer después de `delete[] arr;`?
Asignar `arr = nullptr;` para no dejar un **puntero colgante**.
:::
