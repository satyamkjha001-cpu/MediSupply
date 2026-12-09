
import asyncHandler from '../../../utils/async-handler.js';
import { HTTP_STATUS, MESSAGES } from '../../../utils/constants.js';

import {
    createSupplierService,
    getAllSuppliersService,
    getSupplierByIdService,
    updateSupplierService,
    deleteSupplierService,
    searchSuppliersService,
    filterSuppliersService,
    getSuppliersPaginatedService,
    getSuppliersSortedService,
    searchSuppliersAdvancedService,
    getSuppliersCountService,
    addSupplierProductService,
    getSupplierProductsService,
    updateSupplierProductService,
    deleteSupplierProductService
} from '../services/supplier.service.js';

// ---------------------------------------------------------------------------
// Supplier CRUD Controllers
// ---------------------------------------------------------------------------

export const createSupplier = asyncHandler(async (req, res) => {
    const supplier = await createSupplierService(req.body, req.user.id);

    res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        message: MESSAGES.CREATED,
        data: supplier
    });
});

export const getSuppliers = asyncHandler(async (req, res) => {
    const suppliers = await getAllSuppliersService();

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: suppliers.length,
        data: suppliers
    });
});

export const getSupplierById = asyncHandler(async (req, res) => {
    const supplier = await getSupplierByIdService(
        Number(req.params.id),
        { includeUnverified: Boolean(req.organizationMembership) }
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        data: supplier
    });
});

export const updateSupplier = asyncHandler(async (req, res) => {
    const supplier = await updateSupplierService(
        Number(req.params.id),
        req.body
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: MESSAGES.UPDATED,
        data: supplier
    });
});

export const deleteSupplier = asyncHandler(async (req, res) => {
    const deleted = await deleteSupplierService(Number(req.params.id));

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: MESSAGES.DELETED,
        data: deleted
    });
});

// ---------------------------------------------------------------------------
// Search, Filter, Pagination, Sort, Count Controllers
// ---------------------------------------------------------------------------

export const searchSuppliers = asyncHandler(async (req, res) => {
    const { q, page, limit } = req.query;

    const result = await searchSuppliersService(q, {
        page,
        limit
    });

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data
    });
});

export const filterSuppliers = asyncHandler(async (req, res) => {
    const { name, email, status, page, limit } = req.query;

    const result = await filterSuppliersService(
        { name, email, status },
        { page, limit }
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data
    });
});

export const getSuppliersPagination = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;

    const result = await getSuppliersPaginatedService({
        page,
        limit
    });

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data
    });
});

export const getSuppliersSort = asyncHandler(async (req, res) => {
    const { sortBy, order } = req.query;

    const suppliers = await getSuppliersSortedService(sortBy, order);

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: suppliers.length,
        data: suppliers
    });
});

export const searchSuppliersAdvanced = asyncHandler(async (req, res) => {
    const {
        q,
        status,
        sortBy,
        order,
        page,
        limit
    } = req.query;

    const result = await searchSuppliersAdvancedService({
        searchTerm: q,
        status,
        sortBy,
        order,
        page,
        limit
    });

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data
    });
});

export const getSuppliersCount = asyncHandler(async (req, res) => {
    const total = await getSuppliersCountService();

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        data: {
            total
        }
    });
});

// ---------------------------------------------------------------------------
// Supplier Product Listing Controllers
// ---------------------------------------------------------------------------

export const addSupplierProduct = asyncHandler(async (req, res) => {
    const listing = await addSupplierProductService(
        Number(req.params.id),
        req.body
    );

    res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        message: MESSAGES.CREATED,
        data: listing
    });
});

export const getSupplierProducts = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;

    const result = await getSupplierProductsService(
        Number(req.params.id),
        { page, limit }
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: result.data.length,
        pagination: result.pagination,
        data: result.data
    });
});

export const updateSupplierProduct = asyncHandler(async (req, res) => {
    const listing = await updateSupplierProductService(
        Number(req.params.id),
        Number(req.params.productId),
        req.body
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: MESSAGES.UPDATED,
        data: listing
    });
});

export const deleteSupplierProduct = asyncHandler(async (req, res) => {
    const deleted = await deleteSupplierProductService(
        Number(req.params.id),
        Number(req.params.productId)
    );

    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: MESSAGES.DELETED,
        data: deleted
    });
});
