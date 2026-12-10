# US-### — Codificador de cabeceras

**Componente:** `src/features/header-encoder/components/HeaderEncoder.tsx`
**Ruta:** `/generic-protocol/encoder` (reemplaza `/generic-protocol/messages`)
**Depende de:** el mismo diagrama compartido y el mismo selector de protocolos que el Decodificador de cabeceras (ver su CA-1 a CA-3).

---

## Historia de usuario

- **Como** estudiante de redes que diseñó un protocolo —o guardó una copia de uno compartido— y necesita armar una cabecera concreta con él,
- **Quiero** elegir el protocolo, llenar su propio diagrama como formulario y obtener la secuencia hexadecimal resultante,
- **Para** comprobar por mi cuenta cómo cada valor se convierte en bits dentro de su campo y cómo esos bits forman los bytes, sin pedirle al docente que revise mi codificación a mano.

**Prioridad:** Must
**Estado:** Hecho

---

## Valor

**Para el estudiante:** elimina los errores mecánicos de codificar a mano: convertir mal un decimal a binario, no rellenar con ceros a la izquierda hasta el ancho del campo, desalinear un campo que cruza dos bytes, escribir una IP o una MAC en el orden equivocado, o meter un valor que no cabe en los bits del campo. Ver el hexadecimal de cada campo junto a la secuencia completa cierra el ciclo diseñar → usar del constructor.

**Para el docente:** deja de recibir «¿así queda la cabecera?», «¿cuánto es esto en hexadecimal con 13 bits?» y «¿por qué no me cabe el valor?». La asesoría queda para lo conceptual: qué valores tienen sentido en cada campo, por qué un campo mide lo que mide, qué hace el receptor con un valor inesperado.

---

## Criterios de aceptación

**CA-1 — Reemplaza a «Mensajes»**
GIVEN el usuario abre el grupo Protocolo Genérico del sidebar
WHEN lo recorre
THEN ya no existe la entrada «Mensajes», y en su lugar aparecen «Codificador de cabeceras» y «Decodificador de cabeceras».

**CA-2 — Estado inicial y elección de protocolo**
GIVEN el usuario abre el Codificador
WHEN la pestaña carga
THEN ve el mismo selector de protocolos que el Decodificador, con los mismos estados vacío y sin sesión; y WHEN elige un protocolo, THEN se dibuja su diagrama con la regla del ancho guardado, convertido en formulario.

**CA-3 — Diagrama como formulario con valores por defecto**
GIVEN hay un protocolo elegido
WHEN el formulario aparece
THEN cada celda del diagrama tiene su control según el tipo, con un valor por defecto: entero sin signo en decimal (0); bandera como interruptor (inactiva); enumeración como lista con los códigos y etiquetas del autor (el primer código); reservado (0); checksum en hexadecimal (`0000`); dirección MAC en notación `0a:1b:2c:3d:4e:5f`; dirección IPv4 en notación punteada (`0.0.0.0`); puerto en decimal (0). Los sub-campos de un grupo tienen cada uno su control. *(Valores por defecto: inventados para llenar el vacío.)*

**CA-4 — Equivalente hexadecimal por campo**
GIVEN el usuario escribe un valor válido en un campo
WHEN termina de escribir
THEN junto al campo aparece su valor en hexadecimal y en binario con el ancho en bits del campo (p. ej. 5 en un campo de 4 bits → `0x5`, `0101`).

**CA-5 — Secuencia hexadecimal en tiempo real**
GIVEN todos los campos son válidos
WHEN el usuario edita cualquier campo
THEN la secuencia hexadecimal de la cabecera, en bytes separados por espacios, se reescribe al instante sin botón de generar, con un botón para copiarla; los bits se escriben en orden de red, el más significativo primero (RFC 791, Apéndice B).

**CA-6 — Pegar una secuencia llena el formulario**
GIVEN hay un protocolo elegido
WHEN el usuario pega o escribe en el campo de la secuencia una secuencia con exactamente los bytes de la cabecera (con o sin espacios, `:` o `0x`)
THEN todos los campos del formulario se llenan con los valores decodificados; y GIVEN la secuencia es más corta o más larga, tiene dígitos no hexadecimales o trae un código de enumeración no definido, THEN se muestra el error que daría el Decodificador, el formulario no cambia, y una secuencia más larga indica que para leer la carga útil se use el Decodificador. *(La remisión al Decodificador: inventada para llenar el vacío.)*

**CA-7 — Valor fuera de rango**
GIVEN el usuario escribe un valor que no cabe en el campo
WHEN termina de escribir
THEN el campo muestra un error con el rango permitido y el motivo, citando la norma cuando el tipo la impone: entero o enumeración fuera de 0…2ⁿ−1 («el campo «X» mide n bits, según el esquema»); IPv4 mal formada (RFC 791); puerto fuera de 0–65535 (RFC 9293, sección 3.1); MAC mal formada (IEEE 802); checksum que no sea hexadecimal del ancho del campo.

**CA-8 — Reservado distinto de cero**
GIVEN el usuario escribe un valor distinto de 0 en un campo reservado
WHEN termina de escribir
THEN el campo muestra un aviso en amarillo de que un campo reservado debería valer 0, y la secuencia se genera igual.

**CA-9 — Relleno de alineación**
GIVEN la longitud del protocolo no es múltiplo de 8 bits
WHEN se genera la secuencia
THEN el último byte se completa con bits en 0, el diagrama los dibuja como «Relleno» y una nota explica cuántos bits se añadieron y por qué.

**CA-10 — Resultado desactualizado**
GIVEN ya había una secuencia en pantalla
WHEN el usuario deja un campo con error o lo vacía para reescribirlo
THEN la última secuencia válida sigue visible atenuada, sin poder copiarla, con un aviso de que está desactualizada; si no había ninguna, se muestra el estado vacío.

**CA-11 — Cargar ejemplo**
GIVEN el usuario no sabe qué valores poner
WHEN usa la acción «Cargar ejemplo» repetidas veces
THEN se cargan por turnos protocolos de ejemplo del constructor (p. ej. UDP) con valores realistas ya llenos. *(Inventado para llenar el vacío, siguiendo el patrón de las demás herramientas.)*

**CA-12 — Limpiar**
GIVEN hay valores en el formulario
WHEN el usuario usa la acción «Limpiar» o pulsa Escape
THEN el formulario vuelve a sus valores por defecto y el protocolo elegido se conserva.

**CA-13 — Bilingüe**
GIVEN el usuario cambia el idioma entre español e inglés
WHEN recorre el codificador
THEN etiquetas, errores, avisos y notas están traducidos en ambos idiomas; los nombres de campos y etiquetas de enumeración se muestran tal como los escribió el autor.

**CA-14 — Fundamentación teórica**
GIVEN el estudiante tiene una duda de teoría sobre cómo un valor se convierte en bits de la cabecera
WHEN baja hasta el final de la herramienta, o presiona el botón `Fundamentación` de la barra de acciones (arriba a la derecha)
THEN la vista se desplaza hasta la sección «Fundamentación teórica», debajo de la herramienta, y el foco pasa a su título; y THEN ve una tarjeta por tema con una explicación breve, escrita para que un estudiante la entienda sin el docente: codificar del valor a los bits (RFC 791, apéndice B; RFC 4648, sección 8), cómo se lee un diagrama de cabecera, números, banderas y códigos, y direcciones y puertos (los mismos temas y referencias del Constructor de protocolos); y THEN cada referencia es un enlace que se abre en una pestaña nueva y lleva al RFC en la sección exacta que la respalda (o a la página donde empieza, en los RFC antiguos sin ancla por sección), o al documento correspondiente cuando no es un RFC; y THEN el texto existe en español y en inglés y escribe «sección», nunca el signo de sección.

---

## Fuera de alcance

- Calcular el checksum automáticamente (se escribe a mano).
- Añadir carga útil después de la cabecera.
- Generar ejercicios en PDF (queda para una historia posterior).
- Modo presentación.
- Enviar la secuencia por la red o guardarla en el servidor.
- Campos de longitud variable u opciones cuya longitud dependa de otro campo.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
