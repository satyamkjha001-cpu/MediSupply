
import express from 'express';
import authenticateUser from '../../../../middleware/auth.middleware.js';
import { requirePlatformRole } from '../../../../middleware/role.middleware.js';

import {
    validateProductId,
    validateCreateProduct,
    validateUpdateProduct,
    validateProductExists,
} from '../validators/product.validator.js';

import {
    createProduct,
    getProducts,
    getProductById,
    updateProduct,
    deleteProduct,
    searchProducts,
    filterProducts,
    getProductsPagination,
    getProductsSort,
    searchProductsAdvanced,
} from '../controllers/product.controller.js';

const productRouter = express.Router();


// ========================================
// FIXED-PATH ROUTES
// Keep these before /:id routes.
// ========================================

productRouter.get('/search', searchProducts);

productRouter.get('/filter', filterProducts);

productRouter.get('/pagination', getProductsPagination);

productRouter.get('/sort', getProductsSort);

productRouter.get('/advanced-search', searchProductsAdvanced);


// ========================================
// COLLECTION ROUTES
// ========================================

productRouter.get('/', getProducts);

productRouter.post(
    '/',
    authenticateUser,
    requirePlatformRole('admin'),
    validateCreateProduct,
    createProduct
);


// ========================================
// SINGLE PRODUCT ROUTES
// ========================================

// GET /:id
productRouter.get(
    '/:id',
    validateProductId,
    getProductById
);


// PATCH /:id
productRouter.patch(
    '/:id',
    authenticateUser,
    requirePlatformRole('admin'),
    validateProductId,
    validateUpdateProduct,
    validateProductExists,
    updateProduct
);


productRouter.delete(
    '/:id',
    authenticateUser,
    requirePlatformRole('admin'),
    validateProductId,
    validateProductExists,
    deleteProduct
);


// ========================================
// EXPORT
// ========================================

export default productRouter;
