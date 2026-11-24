import express from 'express';

import {
  validateOrganizationId,
  validateCreateOrganization,
  validateUpdateOrganization,
  validateOrganizationExists,
  validateUniqueOrganizationFields
} from './organization.validator.js';

import {
  getOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  deleteOrganization,
  searchOrganizations,
  filterOrganizations,
  getOrganizationsPagination,
  getOrganizationsSort,
  searchOrganizationsAdvanced
} from './organization.controller.js';

const organizationRouter = express.Router();

// 1. Fixed paths FIRST (must come before /:id)
organizationRouter.get('/search', searchOrganizations);
organizationRouter.get('/filter', filterOrganizations);
organizationRouter.get('/pagination', getOrganizationsPagination);
organizationRouter.get('/sort', getOrganizationsSort);
organizationRouter.get('/advanced-search', searchOrganizationsAdvanced);

// 2. Collection routes
organizationRouter.get('/', getOrganizations);

organizationRouter.post(
  '/',
  validateCreateOrganization,
  validateUniqueOrganizationFields,
  createOrganization
);

// 3. Dynamic :id routes LAST
organizationRouter.get(
  '/:id',
  validateOrganizationId,
  getOrganizationById
);

organizationRouter.put(
  '/:id',
  validateOrganizationId,
  validateOrganizationExists,
  validateUpdateOrganization,
  validateUniqueOrganizationFields,
  updateOrganization
);

organizationRouter.delete(
  '/:id',
  validateOrganizationId,
  validateOrganizationExists,
  deleteOrganization
);

export default organizationRouter;