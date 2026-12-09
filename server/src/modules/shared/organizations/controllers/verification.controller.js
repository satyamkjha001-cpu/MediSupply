import asyncHandler from '../../../../utils/async-handler.js';
import { HTTP_STATUS } from '../../../../utils/constants.js';

import {
    attachBuyerVerificationService,
    getMyOrganizationsService,
    getPendingVerificationsService,
    getVerificationDetailsService,
    getVerificationDocumentsService,
    getVerificationDocumentService,
    reviewVerificationService,
    storeVerificationDocumentService
} from '../services/verification.service.js';

export const getMyOrganizations = asyncHandler(async (req, res) => {
    const organizations = await getMyOrganizationsService(req.user.id);
    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: organizations.length,
        data: organizations
    });
});

export const attachBuyerVerification = asyncHandler(async (req, res) => {
    const verification = await attachBuyerVerificationService(
        req.params.id,
        req.user.id
    );
    res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        data: verification
    });
});

export const getPendingVerifications = asyncHandler(async (req, res) => {
    const verifications = await getPendingVerificationsService();
    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: verifications.length,
        data: verifications
    });
});

export const getVerificationDetails = asyncHandler(async (req, res) => {
    const verification = await getVerificationDetailsService(
        req.params.id,
        req.params.roleType
    );
    const documents = await getVerificationDocumentsService(
        req.params.id,
        req.params.roleType
    );
    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        data: { ...verification, documents }
    });
});

export const getVerificationDocuments = asyncHandler(async (req, res) => {
    const documents = await getVerificationDocumentsService(
        req.params.id,
        req.params.roleType
    );
    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        count: documents.length,
        data: documents
    });
});

export const uploadVerificationDocument = asyncHandler(async (req, res) => {
    const document = await storeVerificationDocumentService({
        organizationId: req.params.id,
        roleType: req.params.roleType,
        userId: req.user.id,
        file: req.file
    });
    res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        data: document
    });
});

export const downloadVerificationDocument = asyncHandler(async (req, res) => {
    const document = await getVerificationDocumentService({
        organizationId: req.params.id,
        roleType: req.params.roleType,
        documentId: req.params.documentId
    });
    const safeFilename = document.original_filename
        .replace(/[^\w.-]/g, '_')
        .slice(0, 255) || 'verification-document';

    res.set({
        'Content-Type': document.mime_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
    });
    res.status(HTTP_STATUS.OK).send(document.contents);
});

export const reviewVerification = asyncHandler(async (req, res) => {
    const verification = await reviewVerificationService({
        organizationId: req.params.id,
        roleType: req.params.roleType,
        reviewerId: req.user.id,
        decision: req.body.decision,
        reason: req.body.reason
    });
    res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        data: verification
    });
});
