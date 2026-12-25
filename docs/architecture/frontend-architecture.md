# Frontend Architecture

- `src/app/`: Next.js routes and layouts.
- `src/components/`: shared dashboard, layout and UI components.
- `src/features/quotations/components/`: `quotations-page.tsx` picks the RFQ and keeps
  it in the address as `?rfqId=`. `buyer-quotations.tsx` compares and decides;
  `supplier-quotation.tsx` drafts, submits and withdraws.
- `src/features/`: feature services, components and hooks. Larger pages keep
  their code here, and the route file in `src/app/` only renders it.
- `src/lib/api/`: centralized API client and endpoint definitions.
- `src/lib/auth/`: CSRF-browser helper only; no JWT storage.
- `src/contexts/`: React state providers.
- `src/types/`: shared TypeScript types.

The root layout mounts `AuthProvider`. The provider calls `/api/auth/me` once
during session restoration and stores only public user data in React state.
