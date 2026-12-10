# US-### — Calculadora IPv4

**Componente:** `src/features/ipv4-calculator/components/IPv4Calculator.tsx`
**Lógica de dominio:** `src/features/ipv4-calculator/lib/ipv4.ts`, `lib/flsm.ts`, `lib/vlsm.ts`

---

## Historia de usuario

- **Como** estudiante de redes que resuelve un taller de direccionamiento IPv4,
- **Quiero** escribir una dirección y su máscara y ver la red, el broadcast, el rango de hosts y su división en subredes de longitud fija (FLSM) o variable (VLSM),
- **Para** comprobar por mi cuenta el AND con la máscara, cuántos bits añadir y qué bloque le toca a cada segmento, sin esperar a que el docente revise cada cuenta.

**Prioridad:** Must
**Estado:** Hecho

---

## Valor

**Para el estudiante:** elimina los errores mecánicos del direccionamiento: equivocarse al alinear un bloque, contar mal 2ˢ − 2, olvidar la red y el broadcast de cada subred, o asignar VLSM en un orden que deja huecos. Hace visible lo que en papel no se ve: la regla de la subred cero cambia la respuesta (y el interruptor lo muestra), cada requisito cuesta una potencia de 2, y lo que sobra queda dibujado a escala.

**Para el docente:** deja de recibir «¿me da /27 o /26?», «¿esta subred es utilizable?» o «¿por qué no me cabe este segmento?». El error cita el RFC que impone la regla, y la deducción de los bits se muestra paso a paso. La asesoría queda para lo que la calculadora no responde: diseñar el plan de direccionamiento de una topología, decidir cuánto dejar para crecer, o resumir rutas.

---

## Criterios de aceptación

**CA-1 — Tres modos**
GIVEN el estudiante abre la calculadora
WHEN mira la parte superior de la tarjeta
THEN ve un selector con «Red» y, bajo el rótulo «Subredes:», «Longitud fija» y «Longitud variable»; y WHEN cambia de modo THEN cada modo conserva lo que tenía escrito, y si el modo de destino no tenía máscara, recibe la del modo anterior.

**CA-2 — Lectura de una red**
GIVEN el modo «Red», una dirección válida y una máscara entre 0 y 32
WHEN escribe ambas
THEN ve la máscara, la dirección de red, el broadcast, la clase con su rango y el rango de hosts, y la dirección escrita en una fila propia cuando no coincide con la red; y WHEN abre «Ver detalles» THEN ve el primer y el último host, los hosts utilizables, la máscara wildcard, el nombre in-addr.arpa y la forma IPv6 mapeada.

**CA-3 — Campo vacío no es error**
GIVEN un campo todavía vacío (dirección, máscara, bits, subredes, hosts o los hosts de un segmento)
WHEN el estudiante aún no lo ha llenado
THEN no aparece ningún error: se ve el esqueleto de la tabla de resultados con el aviso «Escribe una dirección y una máscara para ver el cálculo».

**CA-4 — Validación de dirección y máscara**
GIVEN una dirección que no tiene cuatro octetos canónicos entre 0 y 255 (`192.168.01.1`, `1.2.3`), o una máscara fuera de 0–32
WHEN la escribe
THEN el campo de la dirección se marca como inválido y aparece el mensaje de error correspondiente, sin resultados.

**CA-5 — Regla de la subred cero**
GIVEN un modo de subredes
WHEN mira el interruptor «Usar subred cero (RFC 1878)», apagado por defecto
THEN con el interruptor apagado se apartan la subred cero y la de todos unos (regla clásica, RFC 950, sección 2.1); y WHEN lo enciende THEN ambas cuentan en los hosts, en el rango y en la deducción de bits, en los dos modos de subredes a la vez. En el modo «Red» el interruptor no aparece.

**CA-6 — Longitud fija por bits añadidos**
GIVEN el modo «Longitud fija» con «Calcular por: Bits añadidos»
WHEN escribe `ip / (máscara + bits)`, con bits entre 1 y 32 − máscara
THEN ve la máscara de red, la máscara de subred (solo los bits añadidos) y la máscara completa con su prefijo, la subred en la que cae la dirección y el rango utilizable de toda la división; y WHEN los bits no caben THEN el error dice cuántos se pueden añadir.

**CA-7 — Longitud fija desde el número de subredes**
GIVEN «Calcular por: Número de subredes» y n subredes necesarias
WHEN lo escribe
THEN la calculadora elige el menor número de bits con 2ˢ − 2 ≥ n (o 2ˢ ≥ n con la subred cero) y muestra la desigualdad resuelta, por ejemplo «2^3 − 2 = 6 ≥ 6 subredes utilizables → se añaden 3 bits (/27), 30 hosts por subred»; y WHEN n no cabe dejando al menos 2 bits de host por subred THEN el error dice el máximo posible y cita RFC 950, sección 2.1.

**CA-8 — Longitud fija desde los hosts por subred**
GIVEN «Calcular por: Hosts por subred» y h hosts necesarios
WHEN lo escribe
THEN la calculadora deja los bits de host mínimos con 2ᵇ − 2 ≥ h, añade todos los demás (el mayor número de subredes) y muestra la desigualdad y el número de subredes utilizables; y WHEN la división no deja ninguna subred utilizable (con la regla clásica hacen falta al menos 2 bits) THEN el error dice cuántos hosts admite como máximo una subred y cita RFC 950, sección 2.1.

**CA-9 — Tabla de subredes de longitud fija**
GIVEN una división de longitud fija calculada
WHEN baja debajo de la tarjeta
THEN ve la tabla «Subredes (n)», paginada de 8, 16 o 32 filas, con el índice, la red, el rango, el broadcast y una marca de utilizable; con la regla clásica, la primera y la última subred aparecen en rojo con su motivo y su cita; y WHEN expande una fila THEN ve su máscara, su clase, sus hosts y sus notaciones. Se listan como máximo 256 subredes, con un aviso que da el total real; y una división nueva vuelve a la primera página.

**CA-10 — Segmentos de longitud variable**
GIVEN el modo «Longitud variable»
WHEN escribe la dirección, la máscara y la lista de segmentos
THEN cada fila tiene un nombre opcional (si queda vacío se llama A, B, C…), sus hosts y un botón para quitarla; «Añadir segmento» agrega filas hasta un máximo de 32; quitar la última fila la deja vacía; y una fila sin hosts se ignora mientras se escribe.

**CA-11 — Asignación VLSM**
GIVEN al menos un segmento con hosts
WHEN la calculadora reparte la red
THEN ordena los segmentos de mayor a menor número de hosts (en un empate respeta el orden escrito), da a cada uno el bloque de potencia de 2 más pequeño que contiene sus hosts más la red y el broadcast, y lo pone en la dirección libre más baja alineada a su tamaño; con la regla clásica ningún bloque empieza en la dirección de red ni termina en el broadcast.

**CA-12 — Resultado VLSM**
GIVEN una asignación calculada
WHEN baja debajo de la tarjeta
THEN ve «Asignación VLSM (n segmentos)» con las direcciones asignadas sobre el total y el porcentaje de hosts aprovechados; una tabla con el segmento, los hosts pedidos y asignables, la red con su prefijo, el rango, el broadcast y los hosts sin usar, que se expande al detalle del bloque; y la lista de bloques libres en CIDR (o «Toda la red quedó asignada»).

**CA-13 — Mapa a escala del espacio de direcciones**
GIVEN una asignación calculada
WHEN mira la barra sobre la tabla
THEN ve la red completa de su dirección de red a su broadcast, con un tramo por bloque proporcional a su tamaño, del mismo color que el punto de su fila, y el espacio libre en gris; y WHEN pasa el puntero (o lo recorre un lector de pantalla) THEN cada tramo dice su segmento o «Libre», su tamaño y su rango.

**CA-14 — Errores VLSM que citan su estándar**
GIVEN un segmento que no cabe
WHEN uno solo necesita un bloque mayor que el permitido (toda la red, o ¼ de ella con la regla clásica)
THEN el error nombra el segmento, sus hosts y el máximo, y cita RFC 950, sección 2.1 y RFC 1878; y WHEN todos juntos no caben THEN el error nombra el primer segmento sin lugar y las direcciones que siguen libres, y cita RFC 4632, sección 3.1.

**CA-15 — Ejemplos por modo**
GIVEN cualquier modo
WHEN presiona «Ejemplo» en la barra de acciones
THEN se carga el siguiente ejemplo de ese modo: en «Longitud fija» los ejemplos alternan entre bits, número de subredes y hosts; en «Longitud variable», una red con segmentos con nombre (Ventas, Laboratorio, Enlace WAN…) que cabe con cualquiera de las dos reglas.

**CA-16 — Limpiar, con confirmación para los segmentos**
GIVEN datos escritos
WHEN presiona «Limpiar» (o `ESC`)
THEN se borran la dirección y los campos de todos los modos, sin preguntar; y WHEN la lista de «Longitud variable» tiene segmentos escritos THEN antes se abre un diálogo que dice cuántos segmentos se pierden y que no se puede deshacer, con «Cancelar» y «Limpiar»; `ESC` cierra ese diálogo sin volver a abrirlo. El botón está deshabilitado cuando no hay nada escrito.

**CA-17 — Generar ejercicios**
GIVEN el docente o el estudiante quiere practicar
WHEN elige «Generar ejercicios»
THEN obtiene un PDF con la dificultad y la cantidad elegidas: fácil (red, broadcast, máscara, clase en prefijos /8, /16 y /24), medio (prefijos a mitad de octeto, más cuántos bits añadir para n subredes o h hosts con la regla clásica) y difícil (subredes de bits añadidos, más una asignación VLSM de 3 a 5 segmentos con la subred cero, cuya respuesta da `nombre: red/prefijo` en el orden del enunciado). Cada respuesta es la misma que da la calculadora.

**CA-18 — Fundamentación teórica**
GIVEN el estudiante tiene una duda de teoría sobre máscaras y subredes
WHEN baja hasta el final de la herramienta, o presiona el botón `Fundamentación` de la barra de acciones (arriba a la derecha)
THEN la vista se desplaza a la sección «Fundamentación teórica», debajo de la herramienta, con una tarjeta por tema, en explicaciones breves que un estudiante entiende sin el docente: la máscara, red y host (RFC 4632, sección 3.1; RFC 950, sección 2.1; RFC 1122, sección 3.2.1.3), las clases A a E (RFC 791, sección 3.2; RFC 1112, sección 4; RFC 4632, sección 2), las subredes y la subred cero (RFC 950, sección 2.1; RFC 1878; RFC 1812, sección 4.2.2.11), la longitud fija FLSM (RFC 950, sección 2.1; RFC 1878), la longitud variable VLSM (RFC 1878; RFC 4632, sección 3.1; RFC 1812, sección 4.2.2.11) y la wildcard, in-addr.arpa e IPv6 mapeada (RFC 1035, sección 3.5; RFC 4291, sección 2.5.5.2); y THEN cada referencia es un enlace que se abre en una pestaña nueva en la sección exacta (o en la página donde empieza, en los RFC antiguos sin ancla); y THEN el texto existe en español y en inglés y escribe «sección», nunca el signo de sección.

**CA-19 — Bilingüe y accesible**
GIVEN la interfaz en español o en inglés
WHEN se usa cualquier modo
THEN todo el texto (modos, campos, desigualdades, errores, nombres de ejemplo, diálogo) sale de los archivos de idioma; las filas de segmentos tienen etiquetas accesibles que nombran el segmento («Hosts del segmento B», «Quitar el segmento B»), y la marca de utilizable tiene texto para lectores de pantalla.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
