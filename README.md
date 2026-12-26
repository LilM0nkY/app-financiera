# Mi saldo

Etapa 2. App personal en React, TypeScript y Vite. Los movimientos solo se guardan en IndexedDB del navegador donde se registran. No hay sincronización. Usa datos ficticios para probar en Windows.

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

En Ajustes → Exportar respaldo, elige Guardar en Archivos y selecciona En mi iPhone para mantenerlo local. Si el navegador no permite compartir archivos, se descarga el JSON. No está cifrado. La persistencia depende del navegador. Borrar los datos del sitio puede eliminar los registros.

## Evolución de los datos

La versión 1 guarda lugares y movimientos. Un ajuste guarda una diferencia con signo. Un traspaso enlaza dos lugares. Los importes son pesos enteros y las fechas se guardan como AAAA-MM-DD. La importación valida todos los datos y reemplaza ambas tablas en una sola transacción tras confirmar.

La versión 2 agrega la tabla bills sin modificar los movimientos ni los lugares. Los respaldos v1 siguen siendo válidos. Al importar una copia v1 se reemplaza todo el contenido actual, incluidas las cuentas de la etapa 2. Guarda un respaldo nuevo antes de importar.

## Cuentas, cuotas y apartados

Desde Inicio entra a Ver cuentas. Crea una cuenta única, mensual o en cuotas. En cada vencimiento puedes editar solo ese monto, reservar dinero y registrar el pago desde un lugar. El importe que indicas en Apartar es el total que quieres reservar. Escribe cero para liberar la reserva.

Un vencimiento del día 31 pasa al último día de los meses cortos y recupera el día original en el siguiente mes que lo admita. La sugerencia mensual divide lo que falta entre los meses disponibles, incluido el actual y el del vencimiento, y redondea hacia arriba.

El total del mes incluye las cuentas vencidas de ese mes. La cifra de atrasadas incluye todas las fechas anteriores a hoy. El disponible cuenta cada vencimiento pendiente hasta fin de mes una vez y resta también las reservas futuras. Registrar un pago crea un gasto y libera el apartado en una sola transacción. Puedes deshacerlo desde Historial para recuperar el saldo y la reserva.

Para probar en Edge con la vista previa activa, ejecuta `node tests/accounts.mjs`. El perfil temporal se cierra al finalizar. Si hay una copia de la compilación anterior en .qa/v1, la prueba también verifica el cambio de versión con un saldo de prueba.
