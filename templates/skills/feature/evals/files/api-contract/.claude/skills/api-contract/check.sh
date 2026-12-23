#!/bin/sh
# Every app.Map<Method>("<path>") in Program.cs must be in openapi.yaml with that method.
missing=0
# Newlines become spaces first: the path may be on the line after the opening parenthesis.
routes=$(tr '\n' ' ' < src/Orders/Program.cs | grep -oE '\.Map(Get|Post|Put|Patch|Delete)\( *"[^"]+"' | sed -E 's/\.Map([A-Za-z]+)\( *"([^"]+)"/\1 \2/')
while read -r method path; do
  method=$(echo "$method" | tr '[:upper:]' '[:lower:]')
  awk -v p="  $path:" -v m="    $method:" '$0 == p { on = 1; next } /^  [^ ]/ { on = 0 } on && $0 == m { found = 1 } END { exit !found }' openapi.yaml ||
    { echo "missing in openapi.yaml: $method $path"; missing=1; }
done <<ROUTES
$routes
ROUTES
[ $missing = 0 ] && echo "contract ok: $(echo "$routes" | wc -l | tr -d ' ') routes"
exit $missing
