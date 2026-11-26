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

// Uncomment and adjust the paths to match your project
// import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = Router();

/* -------------------------------------------------------------------------- */
/*                                Global middleware                           */
/* -------------------------------------------------------------------------- */

// Require a logged-in user for every organization route
// router.use(authenticate);

/* -------------------------------------------------------------------------- */
/*                      Fixed paths (must come before "/:id")                 */
/* -------------------------------------------------------------------------- */

// GET /search?q=term&page=1&limit=10
router.get('/search', searchBuyers);

// GET /filter?name=acme&email=@acme.com&page=1&limit=10
router.get('/filter', filterBuyers);

// GET /sorted?sortBy=name&order=desc
router.get('/sorted', getBuyersSorted);

// GET /advanced-search?q=term&sortBy=name&order=asc&page=1&limit=10
router.get('/advanced-search', searchBuyersAdvanced);

// GET /count
router.get('/count', getBuyersCount);

/* -------------------------------------------------------------------------- */
/*                               Collection routes                            */
/* -------------------------------------------------------------------------- */

router
    .route('/')
    // GET /  -> list all buyer organizations
    .get(getAllBuyers)
    // POST / -> create a buyer organization
    .post(createBuyer);

/* -------------------------------------------------------------------------- */
/*                               Single-item routes                           */
/* -------------------------------------------------------------------------- */

router
    .route('/:id')
    // GET /:id    -> get one buyer organization
    .get(getBuyerById)
    // PUT /:id    -> update a buyer organization
    .put(updateBuyer)
    // PATCH /:id  -> partial update (same handler, only sent fields change)
    .patch(updateBuyer)
    // DELETE /:id -> delete a buyer organization
    // Consider restricting this: .delete(authorize('admin'), deleteBuyer)
    .delete(deleteBuyer);

export default router;