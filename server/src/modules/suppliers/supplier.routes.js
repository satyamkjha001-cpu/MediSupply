
import express from 'express';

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
} from './supplier.validator.js';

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
} from './supplier.controller.js';

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

const supplierRouter = express.Router();

// ---------------------------------------------------------------------------
// 1. Fixed Routes
// Always define fixed paths before /:id routes.
// ---------------------------------------------------------------------------

// Search suppliers
supplierRouter.get(
    '/search',
    validateSearchSupplierQuery,
    validatePaginationQuery,
    searchSuppliers
);

// Filter suppliers
supplierRouter.get(
    '/filter',
    validateFilterSupplierQuery,
    validatePaginationQuery,
    filterSuppliers
);

// Paginate suppliers
supplierRouter.get(
    '/pagination',
    validatePaginationQuery,
    getSuppliersPagination
);

// Sort suppliers
supplierRouter.get(
    '/sort',
    validateSortSupplierQuery,
    getSuppliersSort
);

// Advanced supplier search
supplierRouter.get(
    '/advanced-search',
    validateAdvancedSearchSupplierQuery,
    validateSortSupplierQuery,
    validatePaginationQuery,
    searchSuppliersAdvanced
);

// Get total supplier count
supplierRouter.get(
    '/count',
    getSuppliersCount
);

// ---------------------------------------------------------------------------
// 2. Collection Routes
// ---------------------------------------------------------------------------

// Get all suppliers
supplierRouter.get(
    '/',
    getSuppliers
);

// Create supplier
supplierRouter.post(
    '/',
    validateCreateSupplier,
    createSupplier
);

// ---------------------------------------------------------------------------
// 3. Individual Supplier Routes
// ---------------------------------------------------------------------------

// Get supplier by ID
supplierRouter.get(
    '/:id',
    validateSupplierId,
    getSupplierById
);

// Update supplier
supplierRouter.put(
    '/:id',
    validateSupplierId,
    validateSupplierExists,
    validateUpdateSupplier,
    updateSupplier
);

// Partially update supplier
supplierRouter.patch(
    '/:id',
    validateSupplierId,
    validateSupplierExists,
    validateUpdateSupplier,
    updateSupplier
);

// Delete supplier
supplierRouter.delete(
    '/:id',
    validateSupplierId,
    validateSupplierExists,
    deleteSupplier
);

// ---------------------------------------------------------------------------
// 4. Supplier Product Listing Routes
// ---------------------------------------------------------------------------

// Get all products listed by a supplier
supplierRouter.get(
    '/:id/products',
    validateSupplierId,
    validateSupplierExists,
    validatePaginationQuery,
    getSupplierProducts
);

// Add a product to a supplier's catalog
supplierRouter.post(
    '/:id/products',
    validateSupplierId,
    validateSupplierExists,
    validateAddSupplierProduct,
    addSupplierProduct
);

// Update a supplier product listing
supplierRouter.patch(
    '/:id/products/:productId',
    validateSupplierId,
    validateProductIdParam,
    validateSupplierExists,
    validateUpdateSupplierProduct,
    updateSupplierProduct
);

// Delete a supplier product listing
supplierRouter.delete(
    '/:id/products/:productId',
    validateSupplierId,
    validateProductIdParam,
    validateSupplierExists,
    deleteSupplierProduct
);

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export default supplierRouter;
