import {
    createOrganizationService,
    getAllOrganizationsService,
    getOrganizationByIdService,
    updateOrganizationService,
    deleteOrganizationService,
    searchOrganizationsService,
    filterOrganizationsService,
    getOrganizationsPaginatedService,
    getOrganizationsSortedService,
    searchOrganizationsAdvancedService
} from '../services/organization.service.js';

// --------------------------------------------------
// HELPER
// --------------------------------------------------

// Builds a controller from a function that calls the right service.
//
// - `getResult` receives (req) and returns the service result.
// - The result's statusCode is used as the HTTP status (default 200).
// - Express 5 automatically forwards rejected promises to the error
//   middleware, so a try/catch with next(error) is not needed here.
//   (If you ever move back to Express 4, wrap this in an asyncHandler.)

const handle = (getResult) => async (req, res) => {
    const result = await getResult(req);

    return res.status(result.statusCode || 200).json(result);
};

// ========================================
// CREATE
// ========================================

export const createOrganization = handle((req) =>
    createOrganizationService(req.body, req.user.id)
);

// ========================================
// READ
// ========================================

export const getOrganizations = handle(() =>
    getAllOrganizationsService()
);

export const getOrganizationById = handle((req) =>
    getOrganizationByIdService(req.params.id)
);

// ========================================
// UPDATE
// ========================================

export const updateOrganization = handle((req) =>
    updateOrganizationService(req.params.id, req.body)
);

// ========================================
// DELETE
// ========================================

export const deleteOrganization = handle((req) =>
    deleteOrganizationService(req.params.id)
);

// ========================================
// SEARCH, FILTER, PAGINATION, SORT
// ========================================

export const searchOrganizations = handle((req) => {
    const { searchTerm, limit, offset } = req.query;

    return searchOrganizationsService(searchTerm, { limit, offset });
});

export const filterOrganizations = handle((req) => {
    const { name, email, phone, address, limit, offset } = req.query;

    return filterOrganizationsService(
        { name, email, phone, address },
        { limit, offset }
    );
});

export const getOrganizationsPagination = handle((req) => {
    const { page, limit } = req.query;

    return getOrganizationsPaginatedService({ page, limit });
});

export const getOrganizationsSort = handle((req) => {
    const { sortBy, order } = req.query;

    return getOrganizationsSortedService(sortBy, order);
});

export const searchOrganizationsAdvanced = handle((req) => {
    const {
        searchTerm,
        name,
        email,
        phone,
        address,
        sortBy,
        order,
        page,
        limit
    } = req.query;

    return searchOrganizationsAdvancedService({
        searchTerm,
        filters: { name, email, phone, address },
        sortBy,
        order,
        page,
        limit
    });
});