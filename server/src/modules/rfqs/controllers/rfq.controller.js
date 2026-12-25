
import {
    createRfqService,
    getRfqByIdService,
    getOrganizationRfqsService,
    editRfqService,
    publishRfqService,
    closeRfqService,
    cancelRfqService,
    getSupplierDiscoverableRfqsService,
    createRfqInvitationService,
    getRfqInvitationsService,
    updateRfqInvitationService,
    getRfqActivityService,
    getNotificationsService,
    markNotificationReadService
} from '../services/rfq.service.js';

import ApiResponse from '../../../utils/api-response.js';

// 1. CREATE RFQ CONTROLLER
export const createRfq = async (req, res, next) => {
    try {
        const organizationId = req.params.organizationId;
        const userId = req.user.id;
        const rfqData = req.body;

        const rfq = await createRfqService( organizationId,userId,rfqData );

        return res.status(201).json(
            new ApiResponse( 201, 'RFQ created successfully.', rfq )
        );

    } catch (error) {
        next(error);
    }
};


// 2. GET RFQ BY ID CONTROLLER
export const getRfqById = async (req, res, next) => {
    try {
        const rfqId = req.params.id;

        const rfq = await getRfqByIdService(
            rfqId,
            req.user.id,
            req.user.platform_role
        );

        return res.status(200).json(
            new ApiResponse( 200,'RFQ retrieved successfully.',rfq)
        );

    } catch (error) {
        next(error);
    }
};


// 3. GET ORGANIZATION RFQS CONTROLLER

export const getOrganizationRfqs = async (req, res, next) => {
    try {
        const organizationId = req.params.organizationId;

        const filters = { page: req.query.page, limit: req.query.limit };

        const result = await getOrganizationRfqsService(
            organizationId,
            req.user.id,
            filters
        );

        return res.status(200).json({
            ...new ApiResponse( 200, 'Organization RFQs retrieved successfully.', result.rfqs ),
            pagination: result.pagination
        });

    } catch (error) {
        next(error);
    }
};

export const editRfq = async (req, res, next) => {
    try {
        const rfq = await editRfqService(
            req.params.id,
            req.user.id,
            req.body
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ updated successfully.', rfq)
        );
    } catch (error) {
        next(error);
    }
};

export const publishRfq = async (req, res, next) => {
    try {
        const rfq = await publishRfqService(req.params.id, req.user.id);
        return res.status(200).json(
            new ApiResponse(200, 'RFQ published successfully.', rfq)
        );
    } catch (error) {
        next(error);
    }
};

export const closeRfq = async (req, res, next) => {
    try {
        const rfq = await closeRfqService(req.params.id, req.user.id);
        return res.status(200).json(
            new ApiResponse(200, 'RFQ closed successfully.', rfq)
        );
    } catch (error) {
        next(error);
    }
};

export const cancelRfq = async (req, res, next) => {
    try {
        const rfq = await cancelRfqService(req.params.id, req.user.id);
        return res.status(200).json(
            new ApiResponse(200, 'RFQ cancelled successfully.', rfq)
        );
    } catch (error) {
        next(error);
    }
};

export const getSupplierRfqs = async (req, res, next) => {
    try {
        const result = await getSupplierDiscoverableRfqsService(
            req.query.supplier_organization_id,
            req.user.id,
            req.user.platform_role,
            req.query
        );
        return res.status(200).json({
            ...new ApiResponse(
                200,
                'Published RFQs retrieved successfully.',
                result.rfqs
            ),
            pagination: result.pagination
        });
    } catch (error) {
        next(error);
    }
};

export const createRfqInvitation = async (req, res, next) => {
    try {
        const invitation = await createRfqInvitationService(
            req.params.id,
            req.body.supplier_organization_id,
            req.user.id
        );
        return res.status(201).json(
            new ApiResponse(201, 'Supplier invitation created successfully.', invitation)
        );
    } catch (error) {
        next(error);
    }
};

export const getRfqInvitations = async (req, res, next) => {
    try {
        const invitations = await getRfqInvitationsService(
            req.params.id,
            req.user.id,
            req.user.platform_role
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ invitations retrieved successfully.', invitations)
        );
    } catch (error) {
        next(error);
    }
};

export const updateRfqInvitation = async (req, res, next) => {
    try {
        const invitation = await updateRfqInvitationService(
            req.params.id,
            req.params.invitationId,
            req.body.status,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ invitation updated successfully.', invitation)
        );
    } catch (error) {
        next(error);
    }
};

export const getRfqActivity = async (req, res, next) => {
    try {
        const activity = await getRfqActivityService(
            req.params.id,
            req.user.id,
            req.user.platform_role
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ activity retrieved successfully.', activity)
        );
    } catch (error) {
        next(error);
    }
};

export const getNotifications = async (req, res, next) => {
    try {
        const notifications = await getNotificationsService(req.user.id);
        return res.status(200).json(
            new ApiResponse(200, 'Notifications retrieved successfully.', notifications)
        );
    } catch (error) {
        next(error);
    }
};

export const markNotificationRead = async (req, res, next) => {
    try {
        const notification = await markNotificationReadService(
            req.params.notificationId,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'Notification marked as read.', notification)
        );
    } catch (error) {
        next(error);
    }
};
