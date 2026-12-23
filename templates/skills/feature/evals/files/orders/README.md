# Orders

- `api/`: ASP.NET Core API. `dotnet test tests/Orders.Tests`, `dotnet run --project src/Orders` (port 5080)
- `web/`: React client. `npm test`, `npm run lint`, `npm run dev` (proxies `/api` to the API)
