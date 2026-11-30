
import { HTTP_STATUS } from '../../utils/constants.js';

import {
    createBuyerService,
    getAllBuyersService,
    getBuyerByIdService,
    updateBuyerService,
    deleteBuyerService,
    searchBuyersService,
    filterBuyersService,
    getBuyersSortedService,
    searchBuyersAdvancedService,
    getBuyersCountService
} from './buyer.service.js';

// ---------------------------------------------------------------------------
// 1. Create Buyer
// POST /buyers
// ---------------------------------------------------------------------------

const createBuyer = async (req, res, next) => {
    try {
        // Request body is already validated and sanitized by middleware.
        const buyer = await createBuyerService(req.body);

        res.status(HTTP_STATUS.CREATED).json({
            success: true,
            message: 'Buyer organization created successfully.',
            data: buyer
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 2. Get All Buyers
// GET /buyers
// ---------------------------------------------------------------------------

const getAllBuyers = async (req, res, next) => {
    try {
        const buyers = await getAllBuyersService();

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            data: buyers
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 3. Get Buyer By ID
// GET /buyers/:id
// ---------------------------------------------------------------------------

const getBuyerById = async (req, res, next) => {
    try {
        // Keep BIGINT IDs as strings.
        const id = req.params.id;

        const buyer = await getBuyerByIdService(id);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            data: buyer
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 4. Update Buyer
// PUT /buyers/:id
// PATCH /buyers/:id
// ---------------------------------------------------------------------------

const updateBuyer = async (req, res, next) => {
    try {
        const id = req.params.id;

        // Request body is already validated and sanitized.
        const updates = req.body;

        const buyer = await updateBuyerService(id, updates);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            message: 'Buyer organization updated successfully.',
            data: buyer
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 5. Delete Buyer
// DELETE /buyers/:id
// ---------------------------------------------------------------------------

const deleteBuyer = async (req, res, next) => {
    try {
        const id = req.params.id;

        await deleteBuyerService(id);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            message: 'Buyer organization deleted successfully.'
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 6. Search Buyers
// GET /buyers/search?q=apollo&page=1&limit=10
// ---------------------------------------------------------------------------

const searchBuyers = async (req, res, next) => {
    try {
        const { q, page, limit } = req.query;

        const buyers = await searchBuyersService(q.trim(), {
            page,
            limit
        });

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            data: buyers
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 7. Filter Buyers
// GET /buyers/filter?name=apollo&email=gmail.com
// ---------------------------------------------------------------------------

const filterBuyers = async (req, res, next) => {
    try {
        const { name, email, page, limit } = req.query;

        const buyers = await filterBuyersService(
            { name, email },
            { page, limit }
        );

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            data: buyers
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 8. Get Sorted Buyers
// GET /buyers/sorted?sortBy=name&order=ASC
// ---------------------------------------------------------------------------

const getBuyersSorted = async (req, res, next) => {
    try {
        const { sortBy, order } = req.query;

        const buyers = await getBuyersSortedService(
            sortBy,
            order
        );

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            data: buyers
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 9. Advanced Buyer Search
// GET /buyers/advanced-search?q=apollo&sortBy=name&order=ASC
// ---------------------------------------------------------------------------

const searchBuyersAdvanced = async (req, res, next) => {
    try {
        const {
            q,
            sortBy,
            order,
            page,
            limit
        } = req.query;

        const result = await searchBuyersAdvancedService({
            searchTerm: q.trim(),
            sortBy,
            order,
            page,
            limit
        });

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: result.buyers.length,
            pagination: result.pagination,
            data: result.buyers
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// 10. Get Total Buyers Count
// GET /buyers/count
// ---------------------------------------------------------------------------

const getBuyersCount = async (req, res, next) => {
    try {
        const total = await getBuyersCountService();

        res.status(HTTP_STATUS.OK).json({
            success: true,
            data: {
                total
            }
        });

    } catch (error) {
        next(error);
    }
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export {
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
};
