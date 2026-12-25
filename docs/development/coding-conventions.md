# Coding Conventions

- Preserve existing ES module and Next.js conventions.
- Put new backend code in `server/src/modules/<plural-name>/` with the standard subfolders.
- Create a folder only when it has a file to hold.
- Use the centralized frontend API client.
- Keep authentication state in the existing auth context.
- Never store JWTs in browser storage.
- Keep security comments focused on intent and threat boundaries.
- Preserve unrelated in-progress work.
