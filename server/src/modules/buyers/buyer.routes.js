
import { Router } from 'express';

import {
    createBuyer,
    getAllBuyers,
    getBuyerById,
    updateBuyer,
    deleteBuyer,
    searchBuyers,
    filterBuyers,
    getBuyersSorted,
    searchBuyersAdvanced,
    getBuyersCount
} from './buyer.controller.js';

import {
    validateBuyerId,
    validateCreateBuyer,
    validateUpdateBuyer,
    validateBuyerExists,
    validateSearchBuyerQuery,
    validateSortBuyerQuery
} from './buyer.validator.js';

// Authentication middleware (enable when auth module is ready)
// import {
//     authenticate,
//     authorize
// } from '../../middlewares/auth.middleware.js';

const router = Router();

// ---------------------------------------------------------------------------
// Global Middleware
// ---------------------------------------------------------------------------

// Apply authentication to all buyer routes when authentication is ready.
// router.use(authenticate);

// ---------------------------------------------------------------------------
// Fixed Routes
// These routes must be defined before /:id.
// ---------------------------------------------------------------------------

// GET /buyers/search?q=apollo
router.get(
    '/search',
    validateSearchBuyerQuery,
    searchBuyers
);

// GET /buyers/filter?name=apollo&email=gmail.com
router.get(
    '/filter',
    filterBuyers
);

// GET /buyers/sorted?sortBy=name&order=ASC
router.get(
    '/sorted',
    validateSortBuyerQuery,
    getBuyersSorted
);

// GET /buyers/advanced-search?q=apollo&sortBy=name&order=ASC
router.get(
    '/advanced-search',
    validateSearchBuyerQuery,
    validateSortBuyerQuery,
    searchBuyersAdvanced
);

// GET /buyers/count
router.get(
    '/count',
    getBuyersCount
);

// ---------------------------------------------------------------------------
// Collection Routes
// ---------------------------------------------------------------------------

// GET /buyers
// POST /buyers
router
    .route('/')
    .get(getAllBuyers)
    .post(
        validateCreateBuyer,
        createBuyer
    );

// ---------------------------------------------------------------------------
// Single Buyer Routes
// ---------------------------------------------------------------------------

// GET /buyers/:id
// PUT /buyers/:id
// PATCH /buyers/:id
// DELETE /buyers/:id

router
    .route('/:id')

    .get(
        validateBuyerId,
        getBuyerById
    )

    .put(
        validateBuyerId,
        validateBuyerExists,
        validateUpdateBuyer,
        updateBuyer
    )

    .patch(
        validateBuyerId,
        validateBuyerExists,
        validateUpdateBuyer,
        updateBuyer
    )

    .delete(
        validateBuyerId,
        validateBuyerExists,
        deleteBuyer
    );

// ---------------------------------------------------------------------------
// Export Router
// ---------------------------------------------------------------------------

export default router;
