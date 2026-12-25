import { Router } from 'express';

import {
    authenticateUser
} from '../../../middleware/auth.middleware.js';

import {
    requirePlatformRole,
    requireOrganizationMembership
} from '../../../middleware/role.middleware.js';

import {
    validateOrganizationId,
    validateCreateRfq,
    validateRfqId,
    validateEditRfq,
    validateSupplierDiscovery,
    validateCreateInvitation,
    validateInvitationId,
    validateInvitationStatus,
    validateNotificationId
} from '../validators/rfq.validator.js';

import {
    createRfq,
    getRfqById,
    getOrganizationRfqs,
    editRfq,
    publishRfq,
    closeRfq,
    cancelRfq,
    getSupplierRfqs,
    createRfqInvitation,
    getRfqInvitations,
    updateRfqInvitation,
    getRfqActivity,
    getNotifications,
    markNotificationRead
} from '../controllers/rfq.controller.js';


const rfqRouter = Router();


// CREATE RFQ
rfqRouter.post(
    '/organizations/:organizationId/rfqs',

    authenticateUser,
    requirePlatformRole('buyer'),
    validateOrganizationId,
    validateCreateRfq,
    createRfq
);


// SUPPLIER RFQ DISCOVERY
rfqRouter.get(
    '/rfqs/discovery',
    authenticateUser,
    requirePlatformRole('supplier', 'admin'),
    validateSupplierDiscovery,
    getSupplierRfqs
);


// AUTHENTICATED NOTIFICATIONS
rfqRouter.get(
    '/notifications',
    authenticateUser,
    getNotifications
);

rfqRouter.patch(
    '/notifications/:notificationId/read',
    authenticateUser,
    validateNotificationId,
    markNotificationRead
);


// GET RFQ BY ID
rfqRouter.get(
    '/rfqs/:id',

    authenticateUser,
    validateRfqId,
    getRfqById
);


// EDIT RFQ
rfqRouter.patch(
    '/rfqs/:id',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqId,
    validateEditRfq,
    editRfq
);


// RFQ LIFECYCLE
rfqRouter.post(
    '/rfqs/:id/publish',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqId,
    publishRfq
);

rfqRouter.post(
    '/rfqs/:id/close',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqId,
    closeRfq
);

rfqRouter.post(
    '/rfqs/:id/cancel',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqId,
    cancelRfq
);


// PRIVATE RFQ INVITATIONS
rfqRouter.post(
    '/rfqs/:id/invitations',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqId,
    validateCreateInvitation,
    createRfqInvitation
);

rfqRouter.get(
    '/rfqs/:id/invitations',
    authenticateUser,
    validateRfqId,
    getRfqInvitations
);

rfqRouter.patch(
    '/rfqs/:id/invitations/:invitationId',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateRfqId,
    validateInvitationId,
    validateInvitationStatus,
    updateRfqInvitation
);


// RFQ ACTIVITY
rfqRouter.get(
    '/rfqs/:id/activity',
    authenticateUser,
    validateRfqId,
    getRfqActivity
);


// GET ORGANIZATION RFQS
rfqRouter.get(
    '/organizations/:organizationId/rfqs',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateOrganizationId,
    requireOrganizationMembership({
        paramName: 'organizationId',
        allowedRoles: ['owner', 'admin']
    }),
    getOrganizationRfqs
);


export default rfqRouter;