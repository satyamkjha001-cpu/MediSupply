/**
 * Centralized API endpoint definitions.
 *
 * All paths are relative to the base URL configured through
 * NEXT_PUBLIC_API_URL (for example: http://localhost:4800/api).
 *
 * Keep endpoint paths in this file instead of hardcoding URLs
 * throughout frontend components and services.
 *
 * Important:
 * - Add an endpoint only after its corresponding backend route exists.
 * - Use `base` for collection-level operations.
 * - Use `byId` for operations targeting a specific resource.
 * - Dynamic path segments are generated through functions.
 * - These definitions do not implement API requests; use `apiClient`
 *   from `@/lib/api/client` to make requests.
 */

export const API_ENDPOINTS = {
  /** Backend health-check endpoint. */
  health: "/health",

  /** Cookie-authentication endpoints. */
  auth: {
    register: "/auth/register",
    login: "/auth/login",
    logout: "/auth/logout",
    me: "/auth/me",
    verificationEmail: "/auth/verification-email",
    verifyEmail: "/auth/verify-email",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
  },

  /** Organization management endpoints. */
  organizations: {
    /** Collection: GET, POST */
    base: "/organizations",

    /** Active organization memberships and verification state for the current user. */
    mine: "/organizations/mine",

    /** Admin review queue. */
    pendingVerifications: "/organizations/verifications/pending",

    /** Attach a buyer capability to an organization the user owns/administers. */
    buyerVerification: (id: ResourceId) =>
      `/organizations/${id}/verifications/buyer`,

    /** Organization verification details and documents. */
    verification: (id: ResourceId, role: OrganizationCapability) =>
      `/organizations/${id}/verifications/${role}`,
    verificationDocuments: (id: ResourceId, role: OrganizationCapability) =>
      `/organizations/${id}/verifications/${role}/documents`,
    verificationDocumentDownload: (
      id: ResourceId,
      role: OrganizationCapability,
      documentId: ResourceId
    ) =>
      `/organizations/${id}/verifications/${role}/documents/${documentId}/download`,

    /** Individual organization: GET, PUT, DELETE */
    byId: (id: ResourceId) => `/organizations/${id}`,

    /** Organization search and listing operations. */
    search: "/organizations/search",
    filter: "/organizations/filter",
    pagination: "/organizations/pagination",
    sort: "/organizations/sort",
    advancedSearch: "/organizations/advanced-search",
  },

  /** Product catalog endpoints. */
  products: {
    /** Collection: GET, POST */
    base: "/products",

    /** Individual product: GET, PATCH, DELETE */
    byId: (id: ResourceId) => `/products/${id}`,

    /** Product search and listing operations. */
    search: "/products/search",
    filter: "/products/filter",
    pagination: "/products/pagination",
    sort: "/products/sort",
    advancedSearch: "/products/advanced-search",
  },

  /** Buyer RFQ endpoints. */
  rfqs: {
    organizationList: (organizationId: ResourceId, page = 1, limit = 10) =>
      `/organizations/${organizationId}/rfqs?page=${page}&limit=${limit}`,
    create: (organizationId: ResourceId) =>
      `/organizations/${organizationId}/rfqs`,
    byId: (id: ResourceId) => `/rfqs/${id}`,
    edit: (id: ResourceId) => `/rfqs/${id}`,
    publish: (id: ResourceId) => `/rfqs/${id}/publish`,
    close: (id: ResourceId) => `/rfqs/${id}/close`,
    cancel: (id: ResourceId) => `/rfqs/${id}/cancel`,
    discovery: (
      supplierOrganizationId: ResourceId,
      page = 1,
      limit = 10,
      search = "",
      location = ""
    ) =>
      `/rfqs/discovery?supplier_organization_id=${encodeURIComponent(supplierOrganizationId)}&page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&location=${encodeURIComponent(location)}`,
    invitations: (id: ResourceId) => `/rfqs/${id}/invitations`,
    invitationById: (id: ResourceId, invitationId: ResourceId) =>
      `/rfqs/${id}/invitations/${invitationId}`,
    activity: (id: ResourceId) => `/rfqs/${id}/activity`,
  },
  quotations: {
    create: (rfqId: ResourceId) => `/rfqs/${rfqId}/quotations`,
    mineByRfq: (rfqId: ResourceId, supplierOrganizationId: ResourceId) =>
      `/rfqs/${rfqId}/quotations/mine?supplier_organization_id=${encodeURIComponent(supplierOrganizationId)}`,
    byId: (id: ResourceId) => `/quotations/${id}`,
    versions: (id: ResourceId) => `/quotations/${id}/versions`,
    versionById: (id: ResourceId, versionId: ResourceId) =>
      `/quotations/${id}/versions/${versionId}`,
    submit: (id: ResourceId, versionId: ResourceId) =>
      `/quotations/${id}/versions/${versionId}/submit`,
    withdraw: (id: ResourceId, versionId: ResourceId) =>
      `/quotations/${id}/versions/${versionId}/withdraw`,
    listByRfq: (rfqId: ResourceId) => `/rfqs/${rfqId}/quotations`,
    compareByRfq: (rfqId: ResourceId) => `/rfqs/${rfqId}/quotations/compare`,
    decisionsByRfq: (rfqId: ResourceId) =>
      `/rfqs/${rfqId}/quotation-decisions`,
    accept: (rfqId: ResourceId, quotationId: ResourceId) =>
      `/rfqs/${rfqId}/quotations/${quotationId}/accept`,
    reject: (rfqId: ResourceId, quotationId: ResourceId) =>
      `/rfqs/${rfqId}/quotations/${quotationId}/reject`,
  },
  /** Purchase orders. Created by the API when a quotation is accepted. */
  purchaseOrders: {
    list: (page = 1, limit = 10) =>
      `/purchase-orders?page=${page}&limit=${limit}`,
    byId: (id: ResourceId) => `/purchase-orders/${id}`,
  },
  notifications: {
    base: "/notifications",
    markRead: (id: ResourceId) => `/notifications/${id}/read`,
  },

  /** Supplier management and supplier-product endpoints. */
  suppliers: {
    /** Collection: GET, POST */
    base: "/suppliers",

    /** Individual supplier: GET, PUT, DELETE */
    byId: (id: ResourceId) => `/suppliers/${id}`,

    /** Supplier search and listing operations. */
    search: "/suppliers/search",
    filter: "/suppliers/filter",
    pagination: "/suppliers/pagination",
    sort: "/suppliers/sort",
    advancedSearch: "/suppliers/advanced-search",

    /** Supplier count endpoint. */
    count: "/suppliers/count",

    /** Products associated with a supplier. */
    products: (supplierId: ResourceId) =>
      `/suppliers/${supplierId}/products`,

    /** A specific product associated with a supplier. */
    productById: (
      supplierId: ResourceId,
      productId: ResourceId
    ) => `/suppliers/${supplierId}/products/${productId}`,
  },
} as const;

import type {
  OrganizationCapability,
  ResourceId,
} from "@/types/common";

