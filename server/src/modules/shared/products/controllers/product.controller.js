
import {
    createProductService,
    getAllProductsService,
    getProductByIdService,
    updateProductService,
    deleteProductService,
    searchProductsService,
    filterProductsService,
    getProductsPaginatedService,
    getProductsSortedService,
    searchProductsAdvancedService,
} from '../services/product.service.js';

// ─────────────────────────────────────────────────────────────────────────────
// HELPER
//
// handle() wraps every controller action in the same pattern used by the
// Organizations module:
//
//   - getResult(req) calls the correct service and returns its value.
//   - result.statusCode is used as the HTTP status (falls back to 200).
//   - Express 5 automatically forwards rejected promises to error middleware,
//     so no try/catch is needed here.
// ─────────────────────────────────────────────────────────────────────────────

const handle = (getResult) => async (req, res) => {
    const result = await getResult(req);
    const statusCode = result && typeof result === 'object' && Number.isInteger(result.statusCode)
        ? result.statusCode
        : 200;
    return res.status(statusCode).json(result);
};


// ========================================
// CREATE
// ========================================

export const createProduct = handle((req) =>
    createProductService(req.body)
);


// ========================================
// READ
// ========================================

export const getProducts = handle(() =>
    getAllProductsService()
);

export const getProductById = handle((req) =>
    getProductByIdService(req.params.id)
);


// ========================================
// UPDATE
// ========================================

export const updateProduct = handle((req) =>
    updateProductService(req.params.id, req.body)
);


// ========================================
// DELETE
// ========================================

export const deleteProduct = handle((req) =>
    deleteProductService(req.params.id)
);


// ========================================
// SEARCH, FILTER, PAGINATION, SORT
// ========================================

export const searchProducts = handle((req) => {
    const { searchTerm, limit, offset } = req.query;
    return searchProductsService(searchTerm, { limit, offset });
});

export const filterProducts = handle((req) => {
    const filters = { ...req.query };
    const limit = filters.limit;
    const offset = filters.offset;
    delete filters.limit;
    delete filters.offset;
    return filterProductsService(
        filters,
        { limit, offset }
    );
});

export const getProductsPagination = handle((req) => {
    const { page, limit } = req.query;
    return getProductsPaginatedService({ page, limit });
});

export const getProductsSort = handle((req) => {
    const { sortBy, order } = req.query;
    return getProductsSortedService(sortBy, order);
});

export const searchProductsAdvanced = handle((req) => {
    const query = { ...req.query };
    const searchTerm = query.searchTerm;
    const sortBy = query.sortBy;
    const order = query.order;
    const page = query.page;
    const limit = query.limit;
    delete query.searchTerm;
    delete query.sortBy;
    delete query.order;
    delete query.page;
    delete query.limit;

    return searchProductsAdvancedService({
        searchTerm,
        filters: query,
        sortBy,
        order,
        page,
        limit,
    });
});
