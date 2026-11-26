
import express from 'express';

import {
    validateProductId,
    validateCreateProduct,
    validateUpdateProduct,
    validateProductExists,
} from './product.validator.js';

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
} from './product.controller.js';

const productRouter = express.Router();

// 1. Fixed-path routes
productRouter.get('/search', searchProducts);
productRouter.get('/filter', filterProducts);
productRouter.get('/pagination', getProductsPagination);
productRouter.get('/sort', getProductsSort);
productRouter.get('/advanced-search', searchProductsAdvanced);

// 2. Collection routes
productRouter.get('/', getProducts);
productRouter.post(
    '/',
    validateCreateProduct,
    createProduct
);

// 3. Dynamic /:id routes
productRouter.get(
    '/:id',
    validateProductId,
    getProductById
);

productRouter.patch(
    '/:id',
    validateProductId,
    validateProductExists,
    validateUpdateProduct,
    updateProduct
);

productRouter.delete(
    '/:id',
    validateProductId,
    validateProductExists,
    deleteProduct
);

export default productRouter;
