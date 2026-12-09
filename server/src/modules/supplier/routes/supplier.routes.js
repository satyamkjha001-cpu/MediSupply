
import express from 'express';
import authenticateUser from '../../../middleware/auth.middleware.js';
import {
    requireOrganizationMembership,
    requirePlatformRole,
    requireVerifiedOrganization
} from '../../../middleware/role.middleware.js';

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------

import {
    validateSupplierId,
    validateProductIdParam,

    validateCreateSupplier,
    validateUpdateSupplier,
    validateSupplierExists,

    validatePaginationQuery,
    validateSearchSupplierQuery,
    validateFilterSupplierQuery,
    validateSortSupplierQuery,
    validateAdvancedSearchSupplierQuery,

    validateAddSupplierProduct,
    validateUpdateSupplierProduct
} from '../validators/supplier.validator.js';

// ---------------------------------------------------------------------------
// Controllers
// ---------------------------------------------------------------------------

import {
    createSupplier,
    getSuppliers,
    getSupplierById,
    updateSupplier,
    deleteSupplier,

    searchSuppliers,
    filterSuppliers,
    getSuppliersPagination,
    getSuppliersSort,
    searchSuppliersAdvanced,
    getSuppliersCount,

    addSupplierProduct,
    getSupplierProducts,
    updateSupplierProduct,
    deleteSupplierProduct
} from '../controllers/supplier.controller.js';

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

const supplierRouter = express.Router();

supplierRouter.use(authenticateUser);

const supplierDiscoveryRoles = requirePlatformRole('buyer', 'admin');
const supplierDetailRoles = requirePlatformRole('buyer', 'supplier', 'admin');
const supplierOwner = requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin'],
    allowAdmin: true
});
const supplierAccess = requireVerifiedOrganization('supplier', {
    paramName: 'id'
});
const supplierMemberAccess = requireOrganizationMembership({
    paramName: 'id'
});
const supplierReadAccess = (req, res, next) => {
    if (req.user.platform_role === 'supplier') {
        return supplierMemberAccess(req, res, next);
    }

    return supplierAccess(req, res, next);
};

// ---------------------------------------------------------------------------
// 1. Fixed Routes
// Always define fixed paths before /:id routes.
// ---------------------------------------------------------------------------

// Search suppliers
supplierRouter.get(
    '/search',
    supplierDiscoveryRoles,
    validateSearchSupplierQuery,
    validatePaginationQuery,
    searchSuppliers
);

// Filter suppliers
supplierRouter.get(
    '/filter',
    supplierDiscoveryRoles,
    validateFilterSupplierQuery,
    validatePaginationQuery,
    filterSuppliers
);

// Paginate suppliers
supplierRouter.get(
    '/pagination',
    supplierDiscoveryRoles,
    validatePaginationQuery,
    getSuppliersPagination
);

// Sort suppliers
supplierRouter.get(
    '/sort',
    supplierDiscoveryRoles,
    validateSortSupplierQuery,
    getSuppliersSort
);

// Advanced supplier search
supplierRouter.get(
    '/advanced-search',
    supplierDiscoveryRoles,
    validateAdvancedSearchSupplierQuery,
    validateSortSupplierQuery,
    validatePaginationQuery,
    searchSuppliersAdvanced
);

// Get total supplier count
supplierRouter.get(
    '/count',
    supplierDiscoveryRoles,
    getSuppliersCount
);

// ---------------------------------------------------------------------------
// 2. Collection Routes
// ---------------------------------------------------------------------------

// Get all suppliers
supplierRouter.get(
    '/',
    supplierDiscoveryRoles,
    getSuppliers
);

// Create supplier
supplierRouter.post(
    '/',
    validateCreateSupplier,
    requirePlatformRole('supplier'),
    requireOrganizationMembership({
        source: 'body',
        field: 'organization_id',
        optional: true,
        allowedRoles: ['owner', 'admin']
    }),
    createSupplier
);

// ---------------------------------------------------------------------------
// 3. Individual Supplier Routes
// ---------------------------------------------------------------------------

// Get supplier by ID
supplierRouter.get(
    '/:id',
    validateSupplierId,
    supplierDetailRoles,
    supplierReadAccess,
    getSupplierById
);

// Update supplier
supplierRouter.put(
    '/:id',
    validateSupplierId,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    validateUpdateSupplier,
    updateSupplier
);

// Partially update supplier
supplierRouter.patch(
    '/:id',
    validateSupplierId,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    validateUpdateSupplier,
    updateSupplier
);

// Delete supplier
supplierRouter.delete(
    '/:id',
    validateSupplierId,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    deleteSupplier
);

// ---------------------------------------------------------------------------
// 4. Supplier Product Listing Routes
// ---------------------------------------------------------------------------

// Get all products listed by a supplier
supplierRouter.get(
    '/:id/products',
    validateSupplierId,
    supplierDetailRoles,
    supplierReadAccess,
    validatePaginationQuery,
    getSupplierProducts
);

// Add a product to a supplier's catalog
supplierRouter.post(
    '/:id/products',
    validateSupplierId,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    requireVerifiedOrganization('supplier', { paramName: 'id' }),
    validateSupplierExists,
    validateAddSupplierProduct,
    addSupplierProduct
);

// Update a supplier product listing
supplierRouter.patch(
    '/:id/products/:productId',
    validateSupplierId,
    validateProductIdParam,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    requireVerifiedOrganization('supplier', { paramName: 'id' }),
    validateSupplierExists,
    validateUpdateSupplierProduct,
    updateSupplierProduct
);

// Delete a supplier product listing
supplierRouter.delete(
    '/:id/products/:productId',
    validateSupplierId,
    validateProductIdParam,
    requirePlatformRole('supplier', 'admin'),
    supplierOwner,
    requireVerifiedOrganization('supplier', { paramName: 'id' }),
    validateSupplierExists,
    deleteSupplierProduct
);

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export default supplierRouter;
