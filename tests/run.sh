#!/bin/sh
# Corre las cinco suites a la vez. OLD=carpeta con la versión 3.6 activa las pruebas de actualización real.
cd "$(dirname "$0")" && T=$(mktemp -d) && for t in datos entreno progreso rutina visual; do node $t.test.js > "$T/$t.log" 2>&1 & done; wait
cat "$T"/*.log; ! grep -q "✗" "$T"/*.log && [ "$(grep -l 'pruebas pasaron' "$T"/*.log | wc -l)" = 5 ]
