# Mi saldo

Etapa 12. App personal en React, TypeScript y Vite. Los movimientos solo se guardan en IndexedDB del navegador donde se registran. No hay sincronización. Usa datos ficticios para probar en Windows.

## Uso diario

En Simular un gasto o Simular cuotas, toca Registrar gasto para revisar el monto, la fecha, los métodos y las cuotas. Puedes elegir una categoría (Otros por defecto) y completar la descripción. Cancelar conserva la simulación. Guardar gasto registra una sola compra y, si partiste de un gasto previsto, reemplaza la previsión. Las simulaciones con fecha futura se pueden registrar cuando llega la fecha.

En Agregar → Gasto, elige el primer lugar y toca Combinar métodos. Indica cuánto sale de cada uno. El último cubre el resto. Al elegir crédito, ajusta las cuotas de cada tarjeta y revisa las fechas. El total ingresado se reparte en pesos enteros sin añadir intereses. El historial muestra un solo gasto. Desde la tarjeta también puedes abrirlo para editar o borrar el conjunto. Los pagos de facturas mantienen sus protecciones. La opción también está disponible al registrar una previsión.

En Agregar, toca una categoría y un lugar. El último lugar usado en un gasto, ingreso o pago de cuenta queda seleccionado si sigue activo. Editar un movimiento anterior no cambia esta preferencia. Solo se guarda en el dispositivo y se limpia al importar un respaldo.

El botón Pagar registra la cuenta directamente desde el lugar y en la fecha que ves. Puedes deshacer el pago desde el detalle. Volver recupera los filtros del historial o la fecha del calendario durante la sesión. Las tarjetas y préstamos sin configurar se encuentran en Menú.

La prueba `node tests/daily.mjs` cubre la actualización desde la etapa 11 si existe la copia local, el uso sin conexión, el doble envío, la navegación y el pago desde el calendario.

## Bienvenida y uso compartido

Comparte [Mi saldo](https://lilm0nky.github.io/app-financiera/) desde Menú → Compartir la app o desde Ajustes. El QR se genera en el dispositivo. El botón de compartir entrega el título y el enlace público. El nombre, el saldo y los respaldos se quedan fuera. Si publicas una copia del proyecto bajo otra dirección, actualiza `publicLink` en `src/intro.ts` y la URL esperada en las pruebas.

Cada instalación tiene sus propios datos. Las personas que usen el mismo perfil del navegador en el mismo dispositivo compartirán el acceso a esa información. No hay cuentas separadas dentro de la misma instalación. En iPhone conviene [agregar la app a Inicio](https://support.apple.com/es-cl/guide/iphone/iphea86e5236/ios) antes de ingresar movimientos y abrirla siempre desde el icono.

- **Empezar** permite elegir un apodo opcional, editar los lugares y revisar los saldos. Cada saldo distinto de cero se guarda una vez como ajuste. El tutorial usa ejemplos sin modificar tus registros.
- **Entrar sin configurar** conserva los tres lugares predeterminados con saldo cero. Puedes cambiar el saludo en Ajustes → Nombre, tutorial y privacidad.
- **Ya tengo un respaldo** abre Ajustes en la sección de respaldos. Elige Importar respaldo y revisa los datos antes de confirmar el reemplazo.
- **Menú → Primeros pasos** repite el tutorial. En Novedades se pueden consultar los cambios de la versión.

La tabla local `device` de IndexedDB v11 guarda el saludo y la versión de novedades vista. No se exporta ni se sustituye al importar. Las instalaciones anteriores conservan su saludo y entran directamente a la app, con su bloqueo habitual si corresponde.

Con la vista previa activa ejecuta `node tests/welcome.mjs` para verificar el uso sin red, los perfiles independientes, la lectura del QR, el contenido que se comparte y la restauración. Si está disponible `.qa/v10`, se prueba la actualización con PIN y portada personalizados.

## Diseño y personalización

En Inicio toca el botón de cuatro cuadros junto a Ajustes. Desde **Menú** puedes buscar secciones por nombre y abrir directamente el calendario, las comparaciones, el cierre mensual o los respaldos. La barra inferior mantiene Inicio, Agregar e Historial.

En **Personalizar Inicio**, disponible en el menú, al final de Inicio y en Ajustes, puedes hacer lo siguiente.

- Elige Cordillera, Atardecer o Simple para la tarjeta del saldo.
- Toca los cuatro accesos para elegir sus destinos. Si eliges uno que ya está en otra posición, ambos intercambian lugar.
- Usa las flechas para mover las siete secciones y el ojo para ocultarlas o mostrarlas. Los importes ocultos siguen contando en el saldo disponible. El saldo principal, los accesos y el recordatorio de respaldo se mantienen fuera de este orden.
- Activa Vista compacta para ver más información en pantallas pequeñas. Las animaciones se desactivan al usar Reducir movimiento.
- Guarda con la marca de verificación superior o con **Guardar diseño**. Volver descarta los cambios pendientes. Para regresar al diseño inicial, toca **Restablecer diseño original** y guarda.

La versión 10 de IndexedDB agrega la tabla local `layout`. Esta preferencia pertenece al dispositivo, como la privacidad. No se exporta ni se reemplaza al importar los datos financieros. Los respaldos anteriores siguen siendo compatibles.

Con la vista previa activa, ejecuta `node tests/layout.mjs` en Windows. La prueba usa Edge sin conexión a 320, 375, 390 y 430 px. Si existe .qa/v9, comprueba también la actualización desde la etapa 9.

## Privacidad y exportaciones

Abre **Ajustes → Respaldo** antes de activar el bloqueo. Elige **Crear respaldo cifrado**, escribe dos veces una contraseña de 12 caracteres o más y toca **Preparar archivo**. Después toca **Guardar archivo cifrado** y comprueba que el archivo esté en la ubicación elegida. La app puede registrar que se compartió o se inició la descarga, pero no puede comprobar que se haya guardado. Guarda la contraseña por separado. No hay recuperación remota.

- **Bloqueo.** En Ajustes → Privacidad, elige Activar PIN. Elige seis dígitos y confírmalos. Se pedirán al abrir la app, al pasar a segundo plano y tras cinco minutos sin interacción. También puedes usar el candado de Inicio. A partir del quinto intento fallido hay una espera progresiva de 30 segundos a 5 minutos. Para modificar o quitar el PIN debes ingresar el actual. La preferencia para ocultar montos en Inicio es independiente del bloqueo.
- **Alcance.** El PIN es una barrera visual. No cifra IndexedDB, no usa Face ID ni garantiza que el sistema oculte la vista previa del selector de apps. La versión 9 de la base agrega una tabla local con la preferencia, el verificador del PIN y el control de intentos. La tabla queda fuera del respaldo y se conserva al importar. Si olvidas el PIN, no borres la app. Puedes usar tu última copia en otro dispositivo o navegador.
- **Importar.** Elige el JSON en Importar respaldo. La app identifica si requiere contraseña y valida el contenido antes de solicitar confirmación. Confirmar reemplaza los datos financieros. Se siguen leyendo las versiones 1 a 8 del JSON. La copia cifrada contiene el mismo JSON v8 dentro de un archivo con formato propio v1. Usa [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) con AES-GCM de 256 bits, vector de 12 bytes, sal aleatoria de 16 bytes y PBKDF2 con SHA-256 y 600.000 iteraciones.
- **Excel.** Exporta movimientos o resúmenes de un mes o de todo el historial. Los archivos CSV usan UTF-8 con BOM, punto y coma y pesos enteros. Si Excel muestra una sola columna, importa desde Datos → Desde texto/CSV y selecciona el delimitador. El listado incluye movimientos internos y pagos de tarjeta. Para conocer el gasto usa el resumen mensual. Los CSV no restauran la app. Tanto el CSV como la opción Exportar JSON sin cifrar generan archivos legibles por quien los tenga.

Con la vista previa activa usa `node tests/security.mjs`. Se prueba sin conexión con datos ficticios a 390 px en Edge. Si existe .qa/v8 se prueba la actualización desde la etapa 8.

## Estadísticas

Abre **Inicio → Resumen mensual**. Las flechas cambian el mes y el botón central vuelve al actual.

- **Resumen** conserva el balance y los gastos por categoría. Las compras con tarjeta se contabilizan en la fecha de compra. Pagar la factura no repite el gasto.
- **Comparar** muestra seis meses de ingresos y gastos. Toca una pareja de barras para consultar sus montos. El selector compara el mes de la cabecera con el anterior o con el mismo mes del año pasado. Usa todos los movimientos registrados en cada período, incluso si el mes actual sigue en curso. Si el valor anterior es cero, solo muestra el cambio en pesos.
- **Calendario** muestra los movimientos registrados, los vencimientos pendientes, los ingresos programados y los préstamos por cobrar. Toca un día para ver el detalle. Un pago registrado aparece en su fecha de pago. Los importes pendientes aparecen en su vencimiento.
- **Cierre** guarda una copia del resumen actual o de un mes anterior. Hay una por mes, con fecha, ingresos, gastos e importes y nombres por categoría. El cierre no bloquea cambios. Si corriges los datos, puedes revisar las diferencias antes de reemplazarlo. Eliminar el cierre conserva los movimientos. Los gráficos siempre usan las cifras actuales.

La versión 8 agrega la tabla de cierres en IndexedDB. Los respaldos incluyen estos datos. Se aceptan versiones de la 1 a la 8. Al confirmar la importación se reemplazan todos los datos, incluidos los cierres. Una copia anterior a la versión 8 no contiene cierres.

Con la vista previa activa, ejecuta `node tests/statistics.mjs` para probar en Edge con datos ficticios a 390 px y sin conexión. Si existe .qa/v7 se prueba también la actualización desde esa versión.

## Prueba en Windows

Desde PowerShell en esta carpeta, con Node.js 24 y Edge instalados, ejecuta lo siguiente. Si la vista previa ya está abierta, basta con visitar el enlace.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4175 --strictPort
```

Abre [Mi saldo](http://127.0.0.1:4175/app-financiera/). En otro terminal puedes ejecutar `node tests/offline.mjs` para probar la app en un perfil temporal de Edge a 390 px. El modo de desarrollo con `npm.cmd run dev` no activa el servicio sin conexión.

1. En Efectivo suma $200.000 como ajuste inicial. Traspasa $50.000 a Cuenta. El total sigue en $200.000.
2. Registra un gasto de $10.000 desde Cuenta. Deben quedar $150.000 en Efectivo y $40.000 en Cuenta. Total y disponible deben ser $190.000.
3. Toca el gasto en Historial, edítalo y luego bórralo. El saldo debe volver a $200.000.
4. Exporta desde Ajustes, agrega otro movimiento e importa el archivo. Cancela primero y verifica que nada cambie. Repite y confirma para recuperar la copia.
5. Espera el aviso de uso sin internet en Ajustes. Desconecta la red y vuelve a abrir la app.

## GitHub Pages e iPhone

En un repositorio dedicado, selecciona Settings → Pages → Source → GitHub Actions. El flujo de publicación usa la ruta del sitio y publica solo dist al subir cambios a main o master. También se puede ejecutar manualmente desde Actions. El código y el saludo serán visibles en un repositorio público. Mantén los archivos de respaldo fuera del proyecto.

Abre la dirección HTTPS de Pages con Safari en el iPhone, toca Compartir → Agregar a pantalla de inicio y activa Abrir como app web si aparece. Entra desde el icono con internet la primera vez. Espera la confirmación en Ajustes y repite las pruebas en modo avión. El enlace de Windows solo funciona en ese PC.

En Ajustes → Respaldo, prepara una copia cifrada y elige Guardar en Archivos y selecciona En mi iPhone para mantenerlo local. Si el navegador no permite compartir archivos, se descarga el archivo. La persistencia depende del navegador. Borrar los datos del sitio puede eliminar los registros.

## Evolución de los datos

La versión 1 guarda lugares y movimientos. Un ajuste guarda una diferencia con signo. Un traspaso enlaza dos lugares. Los importes son pesos enteros y las fechas se guardan como AAAA-MM-DD. La importación valida todos los datos y reemplaza ambas tablas en una sola transacción tras confirmar.

La versión 2 agrega la tabla bills sin modificar los movimientos ni los lugares. Los respaldos v1 siguen siendo válidos. Al importar una copia v1 se reemplaza todo el contenido actual, incluidas las cuentas de la etapa 2. Guarda un respaldo nuevo antes de importar.

## Cuentas, cuotas y apartados

Desde Inicio entra a Ver cuentas. Crea una cuenta única, mensual o en cuotas. En cada vencimiento puedes editar solo ese monto, reservar dinero y registrar el pago desde un lugar. El importe que indicas en Apartar es el total que quieres reservar. Escribe cero para liberar la reserva.

Un vencimiento del día 31 pasa al último día de los meses cortos y recupera el día original en el siguiente mes que lo admita. La sugerencia mensual divide lo que falta entre los meses disponibles, incluido el actual y el del vencimiento, y redondea hacia arriba.

El total del mes incluye las cuentas vencidas de ese mes. La cifra de atrasadas incluye todas las fechas anteriores a hoy. El disponible cuenta cada vencimiento pendiente hasta fin de mes una vez y resta también las reservas futuras. Registrar un pago crea un gasto y libera el apartado en una sola transacción. Puedes deshacerlo desde Historial para recuperar el saldo y la reserva.

Para probar en Edge con la vista previa activa, ejecuta `node tests/accounts.mjs`. El perfil temporal se cierra al finalizar. Si hay una copia de la compilación anterior en .qa/v1, la prueba también verifica el cambio de versión con un saldo de prueba.

## Tarjeta de crédito

La versión 3 añade una tabla para una tarjeta, sus compras y los cambios por factura. Conserva los datos anteriores. Lee también respaldos de las versiones 1 y 2, que no contienen tarjeta. Al importar, los datos del archivo reemplazan todos los del dispositivo tras la confirmación.

1. En Inicio abre Tarjeta de crédito. Ingresa el cupo, el día de facturación y el de pago. La app no pide el número de tarjeta ni se conecta al banco.
2. En Registrar compra escribe el monto total, la fecha y las cuotas. También puedes entrar desde Agregar → Gasto. Se registra una sola compra por el importe total. El cupo baja y los saldos de los lugares se mantienen. Incluye los intereses en el total si corresponde.
3. Las compras del día de cierre entran en ese cierre. El vencimiento es el primer día de pago posterior. Si falta un día en un mes corto, se usa el último día de ese mes. La distribución de cuotas asigna los pesos sobrantes a las primeras.
4. En Facturas elige un cierre para apartar, corregir el total o registrar su pago completo. La corrección reemplaza el total de ese cierre y modifica la deuda sin alterar las compras. Para editar compras de un cierre corregido, restablece el monto calculado. Para editar las de una factura pagada, deshaz primero el pago.
5. El pago se registra localmente. Haz el pago real por separado en tu banco. Al confirmar, baja el saldo del lugar, se libera el apartado y se recupera cupo. Puedes deshacerlo desde Historial. Mientras existan pagos, correcciones o apartados de tarjeta, se mantienen fijas las fechas de corte y pago para conservar los vínculos.

Con la vista previa activa, ejecuta `node tests/credit.mjs` para probar en Edge. Si tienes la compilación anterior en .qa/v2, también verifica la actualización con una cuenta pendiente y un apartado.

## Metas, resumen y calendario

La versión 4 añade metas y lee respaldos de las cuatro versiones. Importar una copia anterior reemplaza también las metas actuales. Guarda un respaldo actualizado antes de importar.

- En Inicio → Metas de ahorro crea una meta con monto y fecha opcional. La sugerencia divide el faltante entre los meses que quedan, incluido el mes actual y el mes de la fecha objetivo. Se redondea hacia arriba. Los abonos reducen el disponible y los retiros lo aumentan sin mover dinero entre lugares.
- Al llegar al 100 %, marca la meta como cumplida cuando efectivamente gastes el dinero. Elige el lugar y la categoría. El registro del gasto y la liberación del ahorro ocurren juntos. Deshacer cumplimiento elimina ese gasto y vuelve a reservar el dinero.
- En Resumen mensual usa las flechas para cambiar de mes y toca el mes para volver al actual. Cada categoría se despliega para mostrar sus gastos. Las compras con tarjeta cuentan completas en la fecha de compra. Se excluyen pagos de tarjeta, ajustes, traspasos, apartados y movimientos internos de ahorro. El balance del mes es la diferencia entre ingresos y gastos.
- Desde un vencimiento pendiente o una factura toca Agregar al calendario. El archivo .ics lleva el nombre del pago sin su monto. Define un evento a las 09:00 del vencimiento y una alerta un día antes. Importa el evento, confirma el aviso y revisa la hora si ya pasó. Cada cuota o mensualidad se agrega por separado. Si cambias o cancelas el vencimiento, edita también el evento en Calendario. La app no envía notificaciones ni modifica los eventos importados.
- Si iOS no ofrece la opción de añadir el evento al abrir el archivo, Apple documenta la importación de adjuntos .ics desde Mail en https://support.apple.com/es-cl/guide/iphone/ipha0d932e96/ios. El calendario elegido puede sincronizar el evento con otros dispositivos.

Para probar en Edge usa `node tests/goals.mjs` con la vista previa activa. Si existe una compilación anterior en .qa/v3, la prueba también verifica la migración desde la etapa 3.

## Personalización y control

- En Ajustes → Categorías puedes crear categorías con nombre, color e icono. Toca una existente para editarla. El cambio de nombre se refleja en todo el historial y en el resumen. Archivar una categoría personalizada la oculta al crear registros nuevos y conserva sus movimientos. Las cinco categorías originales se pueden personalizar y permanecen activas.
- Al agregar o editar un movimiento manual o una compra con tarjeta puedes escribir una descripción y marcar Favorito. Guarda para conservar los cambios. En Agregar, toca un favorito para preparar una copia con la fecha actual. Desde Historial, abre el movimiento y toca Duplicar para copiar el registro guardado. Revisa los datos antes de guardar. La copia se crea sin estrella. Los pagos vinculados a cuentas, facturas o metas se gestionan desde su detalle para evitar gastos duplicados.
- En Historial busca por descripción, comercio, categoría, lugar, fecha o monto. Combina filtros de tipo, categoría, lugar, rango de fechas, montos y favoritos. Los rangos incluyen sus extremos. Los filtros de lugar buscan ambos lados de los traspasos. El filtro de monto usa el valor absoluto.
- Después de siete días sin exportar aparece un aviso en Inicio. El primer plazo comienza al instalar o actualizar a esta versión. Puedes desactivarlo en Ajustes. La fecha corresponde a la exportación o al inicio de la descarga. Comprueba que el archivo esté guardado en Archivos. La app no realiza copias automáticas ni envía notificaciones.
- La versión 5 de IndexedDB añade una tabla de preferencias. La importación acepta respaldos de las versiones 1 a 5. Importar sustituye todos los datos y las preferencias después de confirmar. Exporta una copia actual antes de importar una anterior.

Para comprobar la etapa en Edge, usa `node tests/personal.mjs` con la vista previa en ejecución. Si existe una compilación de la etapa anterior en .qa/v4, la prueba verifica también la actualización con datos ficticios.

## Planificación

Desde Menú → Gastos previstos y simulador puedes activar el gasto diario. También se activa automáticamente al guardar un gasto previsto. Si lo activas manualmente se mantiene hasta que lo desactives. Si se activa al guardar una previsión, se oculta cuando ya no quedan previsiones de hoy o futuras. Desactivarlo conserva las previsiones y deja funcionando las cuentas, los presupuestos y los ingresos recurrentes.

- **Prever un gasto.** Indica nombre, monto y día. Aparece en Calendario y Proyección mientras esté activo. Solo reduce la estimación diaria si cae dentro de su período. No cambia los saldos reales. Usa Registrar al pagar para reemplazarlo por un gasto desde un lugar, o Quitar si ya ingresaste el movimiento por otra vía. Evita repetir cuentas o cuotas.
- **Simular un gasto.** Calcula una compra de hoy sin guardarla. Puedes combinar lugares y tarjetas. El último método cubre el resto. Puedes indicar las cuotas de cada tarjeta. La app reparte el monto indicado sin sumar intereses. Si simulas desde una previsión, se excluye esa previsión del cálculo para evitar contarla dos veces.
- **Respaldo.** El plan admite los campos opcionales enabled y expenses en IndexedDB y en los respaldos. Los respaldos anteriores siguen siendo válidos.

- **Presupuestos.** Elige el mes y define un límite por categoría. El gasto usa las mismas reglas que Resumen mensual, incluidas las compras completas con tarjeta. El límite cambia a amarillo al llegar al 70 % y a rojo al llegar al 90 %. Toca el límite para ajustarlo o eliminarlo. Puedes copiar los que falten del mes anterior. El presupuesto no reserva dinero.
- **Ingresos.** Programa el primer depósito que todavía no hayas registrado, su lugar, categoría, importe y frecuencia mensual, semanal o cada 14 días. Cuando falta el día del mes, se usa el último y se recupera el día original después. Si la primera fecha ya pasó, la app pide confirmación antes de generar el historial pendiente. Pausar omite los días de pausa anteriores a la reanudación.
- **Registro automático.** La app revisa las fechas al abrir, volver al primer plano o cambiar de día mientras está activa. No verifica abonos bancarios ni necesita ejecutarse en segundo plano. Revisa los importes en Historial si el ingreso real cambia. Corregir o borrar un movimiento generado no modifica la programación ni lo vuelve a crear. Eliminar la programación conserva los movimientos.
- **Gasto diario.** Se toma el disponible actual, que ya descuenta metas, apartados y pagos del mes o atrasados sin cubrir. Si el próximo ingreso cae en un mes posterior, también se descuenta la parte sin reservar de los pagos que vencen antes de ese ingreso. El resultado se divide desde hoy hasta el día anterior al próximo ingreso, o hasta fin de mes si no hay ninguno. Se redondea hacia abajo. Si falta dinero, se muestran cero pesos y el déficit.
- **Proyección.** Parte del saldo total registrado, incorpora ingresos recurrentes futuros y descuenta vencimientos pendientes, incluidos atrasos, cuotas y facturas de tarjeta. Si coinciden fechas, los ingresos se aplican primero. No resta metas, apartados ni presupuestos porque no son salidas de dinero. Incluye las compras futuras que anotaste como gastos previstos si la planificación está activa. Los movimientos manuales ya guardados forman parte del saldo inicial. Usa las programaciones para ingresos aún no recibidos.

Con la vista previa activa ejecuta `node tests/planning.mjs`. La prueba usa un perfil temporal de Edge, simula varios meses y verifica que no se repitan ingresos al abrir dos ventanas. Si hay una compilación anterior en .qa/v5, comprueba también la migración.

## Crédito y deudas

La etapa 7 conserva la tarjeta principal y agrega una tabla para las tarjetas adicionales y los préstamos. El respaldo v7 incluye los abonos. Se aceptan las versiones 1 a 7. Importar una copia antigua reemplaza también los datos creados después de esa copia.

- **Tarjetas.** Abre Tarjeta de crédito y toca Otra tarjeta. Usa un alias único, sin números de tarjeta. El selector cambia entre tarjetas. Inicio suma la deuda de todas. Cada tarjeta tiene su propio cupo y calendario.
- **Cargos.** En Registrar compra puedes elegir Saldo inicial para una deuda que aún no hayas registrado. Elige una fecha que la asigne al cierre correcto. El saldo inicial afecta la deuda y el cupo, pero queda fuera del gasto mensual. Los intereses y las comisiones se ingresan manualmente y cuentan como gastos.
- **Abonos.** En la factura, toca Registrar pago y ajusta el monto. Cada abono descuenta dinero del lugar elegido, recupera cupo y libera la parte usada del apartado. El resto sigue pendiente. Los pagos se deshacen del último al primero. Para corregir una factura con abonos, deshaz primero los pagos. Los pagos reales se hacen por separado en el banco.
- **Simular cuotas.** Indica el precio y el costo adicional total en pesos. Revisa el cupo restante y el cambio en cada factura. Se reparten los pesos sobrantes entre las primeras cuotas. Al registrar el gasto se conserva el total con los costos que ingresaste. La app no calcula tasas bancarias.
- **Préstamos.** Elige Debo o Me deben. Si el dinero ya está reflejado en tus saldos, ingresa solo el saldo pendiente. Si registras el dinero recibido o entregado, elige el lugar. Las cuotas son mensuales y los abonos cubren primero las más antiguas. El capital y las devoluciones quedan fuera del resumen de ingresos y gastos. Los vencimientos por pagar reducen el disponible según las reglas de las cuentas. Los cobros de hoy y futuros aparecen en la proyección y solo entran al saldo al registrarlos.

Con la vista previa activa ejecuta `node tests/debts.mjs`. Usa datos ficticios en un perfil temporal de Edge a 390 px. Si existe una compilación en .qa/v6, comprueba la migración. También prueba la app sin conexión y la restauración del respaldo.
