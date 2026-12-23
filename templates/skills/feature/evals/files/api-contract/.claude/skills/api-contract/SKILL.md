---
name: api-contract
description: Keep openapi.yaml in step with the routes in Program.cs. Use when a route or its request or response changed.
---

# api-contract

Clients generate their code from `openapi.yaml`, so a route missing there doesn't exist for them.

1. Describe every new or changed route in `openapi.yaml`: path, method, parameters and each status code it can return.
2. Run `sh .claude/skills/api-contract/check.sh` from the project root. It fails when a route in `Program.cs` is missing from the file.
3. Report the routes you added and the check's last line.
