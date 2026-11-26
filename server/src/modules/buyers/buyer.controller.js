import AppError from '../../utils/app-error.js';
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
} from './organization.service.js';

/* -------------------------------------------------------------------------- */
/*                               Helper functions                             */
/* -------------------------------------------------------------------------- */

// Basic email format check (the database unique constraint is the real guard)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses and validates an ID from the route params.
 * Throws a 400 error if it is not a positive integer.
 */
const parseId = (value) => {
    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(
            'Invalid organization ID',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_ID'
        );
    }

    return id;
};

/**
 * Returns a trimmed string, or undefined if the value is not a non-empty string.
 */
const cleanString = (value) =>
    typeof value === 'string' && value.trim() !== ''
        ? value.trim()
        : undefined;

/**
 * Validates an email and throws a 400 error if the format is wrong.
 */
const assertValidEmail = (email) => {
    if (!EMAIL_REGEX.test(email)) {
        throw new AppError(
            'Invalid email format',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_EMAIL'
        );
    }
};

/* -------------------------------------------------------------------------- */
/*                                 Controllers                                */
/* -------------------------------------------------------------------------- */

// 1. Create buyer organization
// POST /
const createBuyer = async (req, res, next) => {
    try {
        const name = cleanString(req.body.name);
        const email = cleanString(req.body.email);
        const phone = cleanString(req.body.phone);
        const address = cleanString(req.body.address);

        // Name and email are required
        if (!name || !email) {
            throw new AppError(
                'Name and email are required',
                HTTP_STATUS.BAD_REQUEST,
                'MISSING_REQUIRED_FIELDS'
            );
        }

        assertValidEmail(email);

        const buyer = await createBuyerService({ name, email, phone, address });

        res.status(HTTP_STATUS.CREATED).json({
            success: true,
            message: 'Buyer organization created successfully',
            data: buyer
        });
    } catch (error) {
        next(error);
    }
};


// 2. Get all buyer organizations
// GET /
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


// 3. Get buyer organization by ID
// GET /:id
const getBuyerById = async (req, res, next) => {
    try {
        const id = parseId(req.params.id);

        const buyer = await getBuyerByIdService(id);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            data: buyer
        });
    } catch (error) {
        next(error);
    }
};


// 4. Update buyer organization
// PUT/PATCH /:id
const updateBuyer = async (req, res, next) => {
    try {
        const id = parseId(req.params.id);

        // Only pick fields that were actually sent
        const updates = {};

        for (const field of ['name', 'email', 'phone', 'address']) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        // Name and email must not be blanked out
        if (updates.name !== undefined) {
            updates.name = cleanString(updates.name);

            if (!updates.name) {
                throw new AppError(
                    'Name cannot be empty',
                    HTTP_STATUS.BAD_REQUEST,
                    'INVALID_NAME'
                );
            }
        }

        if (updates.email !== undefined) {
            updates.email = cleanString(updates.email);

            if (!updates.email) {
                throw new AppError(
                    'Email cannot be empty',
                    HTTP_STATUS.BAD_REQUEST,
                    'INVALID_EMAIL'
                );
            }

            assertValidEmail(updates.email);
        }

        // Phone and address may be cleared by sending null or an empty string
        for (const field of ['phone', 'address']) {
            if (updates[field] !== undefined) {
                updates[field] = cleanString(updates[field]) ?? null;
            }
        }

        const buyer = await updateBuyerService(id, updates);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            message: 'Buyer organization updated successfully',
            data: buyer
        });
    } catch (error) {
        next(error);
    }
};


// 5. Delete buyer organization
// DELETE /:id
const deleteBuyer = async (req, res, next) => {
    try {
        const id = parseId(req.params.id);

        await deleteBuyerService(id);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            message: 'Buyer organization deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};


// 6. Search buyer organizations
// GET /search?q=term&page=1&limit=10
const searchBuyers = async (req, res, next) => {
    try {
        const searchTerm = cleanString(req.query.q);

        if (!searchTerm) {
            throw new AppError(
                'Search term "q" is required',
                HTTP_STATUS.BAD_REQUEST,
                'MISSING_SEARCH_TERM'
            );
        }

        const buyers = await searchBuyersService(searchTerm, {
            page: req.query.page,
            limit: req.query.limit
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


// 7. Filter buyer organizations
// GET /filter?name=acme&email=@acme.com&page=1&limit=10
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


// 8. Get buyer organizations sorted
// GET /sorted?sortBy=name&order=desc
const getBuyersSorted = async (req, res, next) => {
    try {
        const { sortBy, order } = req.query;

        // Invalid values are rejected by the service with a 400 error
        const buyers = await getBuyersSortedService(sortBy, order);

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            data: buyers
        });
    } catch (error) {
        next(error);
    }
};


// 9. Advanced search (search + sort + pagination)
// GET /advanced-search?q=term&sortBy=name&order=asc&page=1&limit=10
const searchBuyersAdvanced = async (req, res, next) => {
    try {
        const { q, sortBy, order, page, limit } = req.query;

        const { buyers, pagination } = await searchBuyersAdvancedService({
            searchTerm: cleanString(q),
            sortBy,
            order,
            page,
            limit
        });

        res.status(HTTP_STATUS.OK).json({
            success: true,
            count: buyers.length,
            pagination,
            data: buyers
        });
    } catch (error) {
        next(error);
    }
};


// 10. Get total organization count
// GET /count
const getBuyersCount = async (req, res, next) => {
    try {
        const total = await getBuyersCountService();

        res.status(HTTP_STATUS.OK).json({
            success: true,
            data: { total }
        });
    } catch (error) {
        next(error);
    }
};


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