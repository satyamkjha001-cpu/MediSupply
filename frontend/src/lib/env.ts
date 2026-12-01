export const env = {
  apiUrl:
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    "http://localhost:4800/api",
} as const;
