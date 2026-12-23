#!/bin/sh
# Every app.Map<Method>("<path>") in Program.cs must be in openapi.yaml with that method.
missing=0
routes=$(sed -nE 's/.*\.Map(Get|Post|Put|Patch|Delete)\("([^"]+)".*/\1 \2/p' src/Orders/Program.cs)
while read -r method path; do
  method=$(echo "$method" | tr '[:upper:]' '[:lower:]')
  awk -v p="  $path:" -v m="    $method:" '$0 == p { on = 1; next } /^  [^ ]/ { on = 0 } on && $0 == m { found = 1 } END { exit !found }' openapi.yaml ||
    { echo "missing in openapi.yaml: $method $path"; missing=1; }
done <<ROUTES
$routes
ROUTES
[ $missing = 0 ] && echo "contract ok: $(echo "$routes" | wc -l | tr -d ' ') routes"
exit $missing
