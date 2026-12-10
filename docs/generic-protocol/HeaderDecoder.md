# US-### — Decodificador de cabeceras

**Componente:** `src/features/header-decoder/components/HeaderDecoder.tsx`
**Ruta:** `/generic-protocol/decoder`
**Depende de:** el diagrama de solo lectura `src/components/common/ProtocolGrid.tsx` (mismo trazado que el del constructor, en `common/` porque una feature no importa otra); la acción «Añadir a mis protocolos» toca la vista compartida (`SharedProtocolView`).

---

## Historia de usuario

- **Como** estudiante de redes que ya diseñó un protocolo —o recibió uno compartido por un compañero o el docente— y tiene delante una secuencia de bytes capturada o dada en un ejercicio,
- **Quiero** elegir ese protocolo, pegar la secuencia hexadecimal y ver cada campo del diagrama con su valor, o dónde y por qué la secuencia no encaja,
- **Para** comprobar por mi cuenta cómo se reparten los bits entre los campos y qué significa cada valor, sin pedirle al docente que «lea» la cabecera conmigo.

**Prioridad:** Must
**Estado:** Hecho

---

## Valor

**Para el estudiante:** elimina la decodificación a mano, donde nacen los errores mecánicos: contar mal los bits de un campo que no cae en límite de byte, partir mal un campo que cruza dos bytes, olvidar que una bandera es un solo bit, leer un código de enumeración sin saber a qué corresponde, o no notar que la secuencia es más corta que la cabecera. Ver el valor dentro de su celda del diagrama vuelve visible la relación entre el diagrama RFC y los bytes reales.

**Para el docente:** deja de recibir «¿qué valor tiene este campo?», «¿por qué no me cuadra la cabecera?» y «¿esto que sobra qué es?». La asesoría queda para lo conceptual: por qué el protocolo reserva bits, qué pasa si dos extremos interpretan distinto un campo, por qué la carga útil no es parte de la cabecera.

---

## Criterios de aceptación

**CA-1 — Estado inicial**
GIVEN el usuario abre Protocolo Genérico › Decodificador de cabeceras con sesión iniciada
WHEN la pestaña carga
THEN ve un selector de protocolo con los protocolos de su cuenta (los suyos y las copias de protocolos compartidos, CA-3), cada uno con su nombre y su longitud total en bits, y un estado vacío que le pide elegir uno; y GIVEN no tiene ningún protocolo, THEN el estado vacío ofrece ir al Constructor y explica que un protocolo compartido se añade desde su enlace; y GIVEN no ha iniciado sesión, THEN se le pide iniciar sesión en lugar de mostrar un error.

**CA-2 — Elegir protocolo**
GIVEN el selector muestra al menos un protocolo
WHEN el usuario elige uno
THEN se dibuja su diagrama en solo lectura con la regla del ancho guardado, se indica la longitud de la cabecera en bits y en bytes, y se habilita el campo de la secuencia hexadecimal.

**CA-3 — Guardar copia de un protocolo compartido**
GIVEN el usuario con sesión iniciada abre el enlace público de un protocolo de otra persona
WHEN activa «Añadir a mis protocolos»
THEN se guarda en su cuenta una copia con el nombre original y la indicación de que es una copia, que aparece en el selector de este decodificador y del Codificador; y THEN la copia es independiente: si el autor edita el original después, la copia no cambia; y GIVEN no ha iniciado sesión, THEN se le pide iniciar sesión antes de copiar. *(Copia independiente y la indicación «copia»: inventado para llenar el vacío.)*

**CA-4 — Entrada tolerante**
GIVEN hay un protocolo elegido
WHEN el usuario pega o escribe la secuencia con o sin espacios, saltos de línea, `:` o prefijos `0x`
THEN todo separador se ignora y solo cuentan los dígitos hexadecimales; y GIVEN la secuencia contiene un carácter que no es hexadecimal o un número impar de dígitos (medio byte), THEN se muestra un error que señala la posición del problema y no se decodifica nada.

**CA-5 — Decodificación en tiempo real**
GIVEN hay un protocolo elegido
WHEN el usuario cambia la secuencia o elige otro protocolo
THEN el resultado se actualiza al instante, sin botón de decodificar; los bits se leen en orden de red, el más significativo primero (RFC 791, Apéndice B).

**CA-6 — Secuencia válida**
GIVEN la secuencia tiene al menos tantos bits como la cabecera y ningún error de CA-10
WHEN se decodifica
THEN cada celda del diagrama muestra su valor en hexadecimal, y debajo aparece una tabla con una fila por campo: nombre, bits que ocupa (offset de inicio y fin), valor hexadecimal, valor binario con el ancho del campo y valor con formato (CA-7). Cada valor de la tabla se puede copiar.

**CA-7 — Formato según el tipo**
GIVEN la tabla de CA-6 está visible
WHEN el usuario lee la columna de valor con formato
THEN cada tipo se muestra con su lectura natural: entero sin signo → `(entero) 16`; bandera → `(bandera) activa` / `inactiva`; enumeración → `(enum) 2 = SYN`, con la etiqueta que definió el autor; reservado → `(reservado) 0`; checksum → `(checksum) 0xB1E6`, sin verificarlo; dirección MAC → `(MAC) 0a:1b:2c:3d:4e:5f`; dirección IPv4 → `(IPv4) 192.168.0.1`; puerto → `(puerto) 80`.

**CA-8 — Campos compuestos**
GIVEN el protocolo tiene un campo compuesto (p. ej. «Flags»)
WHEN se decodifica
THEN cada sub-campo se decodifica por separado con su propio formato, y en la tabla los sub-campos aparecen agrupados bajo el nombre del grupo.

**CA-9 — Secuencia corta**
GIVEN la secuencia tiene menos bits que la cabecera
WHEN se decodifica
THEN se muestra un error que dice cuántos bits faltan y en qué campo se acabaron los datos (p. ej. «El campo «Puerto destino» necesita 16 bits y solo llegaron 4»); en el diagrama los campos completos muestran su valor, el campo cortado se marca en rojo y los posteriores aparecen atenuados como sin datos.

**CA-10 — Código de enumeración no definido**
GIVEN un campo de enumeración recibe un valor que no está entre los códigos que definió el autor
WHEN se decodifica
THEN la celda de ese campo se marca en rojo en el diagrama y su fila de la tabla muestra el error con el valor recibido y la lista de códigos válidos; los demás campos se siguen decodificando para que el estudiante vea el resto de la cabecera, y la secuencia se anuncia como no válida para ese protocolo.

**CA-11 — Reservado distinto de cero**
GIVEN un campo reservado recibe bits en 1
WHEN se decodifica
THEN la celda se marca en amarillo con un aviso de que un campo reservado debería valer 0, y la secuencia sigue siendo válida.

**CA-12 — Bytes sobrantes como carga útil**
GIVEN la secuencia tiene más bytes que la cabecera
WHEN se decodifica
THEN la cabecera se decodifica normalmente y los bytes restantes aparecen aparte, como «Carga útil», en hexadecimal y con su cantidad de bytes; no se tratan como error.

**CA-13 — Relleno de alineación**
GIVEN la longitud del protocolo no es múltiplo de 8 bits (p. ej. 20 bits)
WHEN el usuario elige el protocolo
THEN la longitud esperada se redondea al byte siguiente y el diagrama dibuja los bits que completan el último byte como «Relleno»; y GIVEN esos bits llegan distintos de 0, THEN se muestra un aviso en amarillo, no un error.

**CA-14 — Cargar ejemplo**
GIVEN el usuario no tiene una secuencia a mano
WHEN usa la acción «Cargar ejemplo» repetidas veces
THEN se cargan por turnos un protocolo de ejemplo del constructor (p. ej. UDP) con una secuencia válida, una con carga útil, una corta y una con un código de enumeración no definido, de modo que cada caso de CA-6 a CA-12 pueda verse. *(Inventado para llenar el vacío, siguiendo el patrón de las demás herramientas.)*

**CA-15 — Limpiar**
GIVEN hay una secuencia escrita
WHEN el usuario usa la acción «Limpiar» o pulsa Escape
THEN la secuencia y el resultado se vacían y el protocolo elegido se conserva.

**CA-16 — Bilingüe**
GIVEN el usuario cambia el idioma entre español e inglés
WHEN recorre el decodificador
THEN etiquetas, formatos de la tabla, errores y avisos están traducidos en ambos idiomas; los nombres de campos y etiquetas de enumeración se muestran tal como los escribió el autor.

**CA-17 — Fundamentación teórica**
GIVEN el estudiante tiene una duda de teoría sobre cómo unos bytes se leen como campos de la cabecera
WHEN baja hasta el final de la herramienta, o presiona el botón `Fundamentación` de la barra de acciones (arriba a la derecha)
THEN la vista se desplaza hasta la sección «Fundamentación teórica», debajo de la herramienta, y el foco pasa a su título; y THEN ve una tarjeta por tema con una explicación breve, escrita para que un estudiante la entienda sin el docente: decodificar de los bits a los valores (RFC 791, apéndice B; RFC 4648, sección 8), errores y advertencias con el principio de robustez (RFC 1122, sección 1.2.2; RFC 791, sección 3.1; registro de IANA), cómo se lee un diagrama de cabecera, números, banderas y códigos, y direcciones y puertos (los mismos temas y referencias del Constructor de protocolos); y THEN cada referencia es un enlace que se abre en una pestaña nueva y lleva al RFC en la sección exacta que la respalda (o a la página donde empieza, en los RFC antiguos sin ancla por sección), o al documento correspondiente cuando no es un RFC; y THEN el texto existe en español y en inglés y escribe «sección», nunca el signo de sección.

---

## Fuera de alcance

- Generar ejercicios en PDF (queda para una historia posterior).
- Modo presentación.
- Verificar el checksum (el algoritmo es texto libre en el esquema).
- Campos de longitud variable u opciones cuya longitud dependa de otro campo.
- Editar el protocolo desde el decodificador (se hace en el Constructor).
- Decodificar varias cabeceras encadenadas (p. ej. la carga útil como otro protocolo).

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
