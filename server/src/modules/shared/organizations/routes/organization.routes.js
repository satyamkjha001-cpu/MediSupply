import express from 'express';
import authenticateUser from '../../../../middleware/auth.middleware.js';
import {
  requireOrganizationMembership,
  requirePlatformRole
} from '../../../../middleware/role.middleware.js';
import { parseVerificationDocument } from '../middleware/document-upload.middleware.js';

import {
  validateOrganizationId,
  validateCreateOrganization,
  validateUpdateOrganization,
  validateOrganizationExists,
  validateUniqueOrganizationFields
} from '../validators/organization.validator.js';
import {
  requireMatchingVerificationRole,
  validateVerificationDecision,
  validateVerificationDocumentId,
  validateVerificationRole
} from '../validators/verification.validator.js';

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
} from '../controllers/organization.controller.js';
import {
  attachBuyerVerification,
  downloadVerificationDocument,
  getMyOrganizations,
  getPendingVerifications,
  getVerificationDetails,
  getVerificationDocuments,
  reviewVerification,
  uploadVerificationDocument
} from '../controllers/verification.controller.js';

const organizationRouter = express.Router();

organizationRouter.use(authenticateUser);

// 1. Fixed paths FIRST (must come before /:id)
organizationRouter.get('/mine', getMyOrganizations);
organizationRouter.get(
  '/verifications/pending',
  requirePlatformRole('admin'),
  getPendingVerifications
);
organizationRouter.get('/search', requirePlatformRole('admin'), searchOrganizations);
organizationRouter.get('/filter', requirePlatformRole('admin'), filterOrganizations);
organizationRouter.get('/pagination', requirePlatformRole('admin'), getOrganizationsPagination);
organizationRouter.get('/sort', requirePlatformRole('admin'), getOrganizationsSort);
organizationRouter.get('/advanced-search', requirePlatformRole('admin'), searchOrganizationsAdvanced);

// 2. Collection routes
organizationRouter.get('/', requirePlatformRole('admin'), getOrganizations);

organizationRouter.post(
  '/',
  requirePlatformRole('buyer'),
  validateCreateOrganization,
  validateUniqueOrganizationFields,
  createOrganization
);

organizationRouter.post(
  '/:id/verifications/buyer',
  validateOrganizationId,
  requirePlatformRole('buyer'),
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin']
  }),
  attachBuyerVerification
);

organizationRouter.get(
  '/:id/verifications/:roleType',
  validateOrganizationId,
  validateVerificationRole,
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin'],
    allowAdmin: true
  }),
  getVerificationDetails
);

organizationRouter.get(
  '/:id/verifications/:roleType/documents',
  validateOrganizationId,
  validateVerificationRole,
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin'],
    allowAdmin: true
  }),
  getVerificationDocuments
);

organizationRouter.get(
  '/:id/verifications/:roleType/documents/:documentId/download',
  validateOrganizationId,
  validateVerificationRole,
  validateVerificationDocumentId,
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin'],
    allowAdmin: true
  }),
  downloadVerificationDocument
);

organizationRouter.post(
  '/:id/verifications/:roleType/documents',
  validateOrganizationId,
  validateVerificationRole,
  requirePlatformRole('buyer', 'supplier'),
  requireMatchingVerificationRole,
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin']
  }),
  parseVerificationDocument,
  uploadVerificationDocument
);

organizationRouter.patch(
  '/:id/verifications/:roleType',
  validateOrganizationId,
  validateVerificationRole,
  requirePlatformRole('admin'),
  validateVerificationDecision,
  reviewVerification
);

// 3. Dynamic :id routes LAST
organizationRouter.get(
  '/:id',
  validateOrganizationId,
  requireOrganizationMembership({ paramName: 'id', allowAdmin: true }),
  getOrganizationById
);

organizationRouter.put(
  '/:id',
  requirePlatformRole('buyer', 'admin'),
  validateOrganizationId,
  requireOrganizationMembership({
    paramName: 'id',
    allowedRoles: ['owner', 'admin'],
    allowAdmin: true
  }),
  validateUpdateOrganization,
  validateUniqueOrganizationFields,
  updateOrganization
);

organizationRouter.delete(
  '/:id',
  requirePlatformRole('admin'),
  validateOrganizationId,
  validateOrganizationExists,
  deleteOrganization
);

export default organizationRouter;