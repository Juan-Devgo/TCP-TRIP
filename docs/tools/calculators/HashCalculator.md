# US-### — Calculadora de Hash

**Componente:** `src/features/hash-calculator/components/HashCalculator.tsx`
**Lógica de dominio:** `src/features/hash-calculator/lib/hash.ts` (Web Crypto `crypto.subtle.digest` y `TextEncoder` nativos del navegador, sin dependencias)

---

## Historia de usuario

- **Como** estudiante de redes que estudia integridad de datos y se encuentra con resúmenes SHA en descargas, certificados y laboratorios,
- **Quiero** escribir o cargar un texto, marcar uno o varios algoritmos (SHA-1, SHA-256, SHA-384, SHA-512) y ver sus resúmenes uno junto a otro, en hexadecimal o en base64,
- **Para** comprobar solo si un hash corresponde a un texto, cuánto mide el resumen de cada algoritmo y por qué el mismo resumen se ve distinto en base64, sin llevar esas preguntas a la asesoría.

**Prioridad:** Could
**Estado:** Hecho

---

## Valor

**Para el estudiante:** vuelve visibles cuatro propiedades que en clase se enuncian pero no se ven: que la función es determinista (el mismo texto da siempre el mismo resumen); que un solo carácter distinto cambia el resumen entero (efecto avalancha); que cada algoritmo produce un resumen de longitud fija sin importar el tamaño de la entrada (160, 256, 384 y 512 bits); y que hexadecimal y base64 son dos escrituras de los mismos bytes, con el relleno `=` de base64 como consecuencia de agrupar de a 3 bytes. Elimina la duda de "¿me dio bien?" al poder recalcular un hash de una guía o de una descarga.

**Para el docente:** deja de responder "¿cuántos caracteres tiene un SHA-256?", "¿por qué mi hash no coincide con el del compañero?" y "¿por qué este hash termina en `=`?". El tiempo de asesoría queda para lo que la herramienta no responde: qué significa resistencia a colisiones y preimagen, por qué un hash solo no autentica (HMAC, firmas), por qué SHA-1 dejó de usarse en certificados y cómo se usan estos resúmenes en TLS e IPsec.

---

## Criterios de aceptación

**CA-1 — Estado inicial**
GIVEN el estudiante abre Herramientas › Calculadoras › Hash
WHEN la herramienta termina de cargar
THEN ve un área de texto vacía, cuatro casillas (SHA-1, SHA-256, SHA-384, SHA-512) todas marcadas, el selector de representación en `Hex`, y la tabla de resultados ya llena con los resúmenes de la cadena vacía (p. ej. SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`), porque la cadena vacía también tiene hash.

**CA-2 — Cálculo en vivo sobre los bytes UTF-8 exactos**
GIVEN hay al menos un algoritmo marcado
WHEN el estudiante escribe o pega en el área de texto
THEN los resúmenes se recalculan en cada pulsación sobre los bytes UTF-8 exactos del texto, sin recortar espacios ni saltos de línea; y GIVEN escribe `abc`, THEN la fila SHA-256 muestra `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` (vector de prueba de FIPS 180-4).

**CA-3 — Determinismo y efecto avalancha**
GIVEN el estudiante escribe `Hola` y anota su resumen
WHEN cambia el texto a `hola` y luego vuelve a `Hola`
THEN el resumen de `hola` no se parece al de `Hola` en ningún tramo, y al volver a `Hola` reaparece exactamente el resumen anotado.

**CA-4 — Tabla comparativa**
GIVEN hay algoritmos marcados
WHEN el estudiante mira los resultados
THEN ve una fila por algoritmo, siempre en el orden SHA-1, SHA-256, SHA-384, SHA-512 sin importar el orden en que se marcaron, con el resumen en `font-mono` y su longitud en bits, bytes y caracteres de la representación activa (SHA-1: 160 / 20 / 40 hex o 28 base64; SHA-256: 256 / 32 / 64 o 44; SHA-384: 384 / 48 / 96 o 64; SHA-512: 512 / 64 / 128 o 88); y THEN la longitud no cambia al alargar el texto.

**CA-5 — Selección de algoritmos**
GIVEN la tabla muestra varias filas
WHEN el estudiante desmarca una casilla
THEN su fila desaparece y las demás no cambian; y WHEN desmarca todas, THEN la tabla se reemplaza por el aviso de elegir al menos un algoritmo, y copiar y descargar quedan deshabilitados.

**CA-6 — Hexadecimal o base64**
GIVEN hay resúmenes en pantalla
WHEN el estudiante cambia el selector entre `Hex` y `Base64`
THEN todos los resúmenes se reescriben en la nueva representación a partir de los mismos bytes, el hexadecimal en minúscula y el base64 con su relleno `=` según RFC 4648 sección 4 (uno en SHA-1 y SHA-256, ninguno en SHA-384, dos en SHA-512); y THEN la columna de caracteres se actualiza mientras bits y bytes se mantienen.

**CA-7 — Aviso de SHA-1**
GIVEN la fila SHA-1 está visible
WHEN el estudiante pasa el cursor o el foco sobre su insignia `obsoleto`
THEN un tooltip explica que ya se pueden fabricar colisiones de SHA-1 y que no debe usarse donde importe la resistencia a colisiones, citando el RFC 6194; y THEN el resumen se sigue calculando con normalidad.

**CA-8 — Copiar**
GIVEN una fila tiene resumen
WHEN el estudiante presiona su botón copiar
THEN el resumen, en la representación activa, pasa al portapapeles y el ícono cambia a un check durante ~1,2 s.

**CA-9 — Cargar un `.txt`**
GIVEN el estudiante tiene un archivo de texto
WHEN presiona cargar y elige un `.txt`
THEN su contenido reemplaza el del área de texto y se recalculan los resúmenes sobre sus bytes exactos, incluido un salto de línea final si el archivo lo tiene; y THEN funciona aunque elija dos veces el mismo archivo.

**CA-10 — Descargar como `.txt`**
GIVEN hay al menos un resumen
WHEN el estudiante presiona descargar
THEN se guarda `hashes.txt` con una línea por algoritmo marcado, en el orden de la tabla y en la representación activa, con la forma `SHA-256: <resumen>`.

**CA-11 — Ejemplo**
GIVEN el estudiante no sabe qué escribir
WHEN activa la acción `Ejemplo` de la barra de herramientas
THEN se carga un texto de muestra y se calculan sus resúmenes; y WHEN la vuelve a activar, THEN se carga el siguiente de la lista, de forma cíclica, incluyendo pares que difieren en un solo carácter para mostrar el efecto avalancha.

**CA-12 — Limpiar**
GIVEN el área de texto está vacía
WHEN el estudiante mira el botón Limpiar
THEN está deshabilitado; y GIVEN hay texto, WHEN presiona el botón, la acción `Limpiar` de la barra de herramientas o la tecla `ESC`, THEN el área se vacía y la tabla vuelve a los resúmenes de la cadena vacía.

**CA-13 — Conteo de caracteres**
GIVEN hay texto en el área
WHEN el estudiante mira el pie del área
THEN ve cuántos caracteres contiene, contando por punto de código y en singular o plural según corresponda.

**CA-14 — Ayuda en contexto**
GIVEN el estudiante no conoce algún término
WHEN pasa el cursor o el foco sobre el botón de información de la tarjeta o de una fila
THEN aparece la explicación correspondiente: qué es un resumen y por qué su longitud es fija (citando FIPS 180-4 / RFC 6234) en la tarjeta, y en el selector de representación por qué base64 ocupa menos caracteres que hex para los mismos bytes (RFC 4648 sección 4).

**CA-15 — Bilingüe y accesible**
GIVEN el usuario cambia el idioma de la aplicación entre español e inglés
WHEN recorre la calculadora
THEN títulos, etiquetas, casillas, encabezados de la tabla, avisos, tooltips y conteos están traducidos en ambos idiomas; y THEN el área de texto tiene su etiqueta asociada, cada casilla su nombre, cada botón de ícono su nombre accesible y el aviso de "ningún algoritmo" se anuncia a lectores de pantalla.

**CA-16 — Fundamentación teórica**
GIVEN el estudiante tiene una duda de teoría sobre qué es un resumen y por qué se ve así
WHEN baja hasta el final de la herramienta, o presiona el botón `Fundamentación` de la barra de acciones (arriba a la derecha)
THEN la vista se desplaza hasta la sección «Fundamentación teórica», debajo de la herramienta, y el foco pasa a su título; y THEN ve una tarjeta por tema con una explicación breve, escrita para que un estudiante la entienda sin el docente: qué es un resumen (FIPS 180-4; RFC 6234, sección 1), que se resumen bytes UTF-8 (RFC 3629, sección 3), bloques y longitud fija (RFC 6234, sección 4), hexadecimal y Base64 (RFC 4648, secciones 8 y 4) y por qué SHA-1 ya no es seguro (RFC 6194, sección 3.1); y THEN cada referencia es un enlace que se abre en una pestaña nueva y lleva al RFC en la sección exacta que la respalda (o a la página donde empieza, en los RFC antiguos sin ancla por sección), o al documento correspondiente cuando no es un RFC; y THEN el texto existe en español y en inglés y escribe «sección», nunca el signo de sección.

---

## Fuera de alcance

- **Generar ejercicios en PDF.** Un resumen SHA no se calcula a mano, así que una hoja de ejercicios no aporta práctica; la herramienta ofrece solo la acción `Ejemplo`.
- Campo para pegar un hash esperado y verificar coincidencia, y comparación de dos entradas lado a lado.
- Aviso específico de salto de línea final o de bytes de la entrada (se calcula sobre los bytes exactos, sin advertencias).
- Otros algoritmos (MD5, SHA-224, SHA-512/256, SHA-3), HMAC y archivos binarios: solo texto, cargado desde `.txt`.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
