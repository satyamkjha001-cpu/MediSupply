import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

export const siteConfig = {
  name: APP_NAME,
  tagline: APP_TAGLINE,
  description:
    "Verified B2B pharmaceutical procurement connecting buyers and suppliers with structured RFQs, quotation comparison, NDAs, and audit trails.",
  supportEmail: "procurement-support@medisupply.example.com",
} as const;
