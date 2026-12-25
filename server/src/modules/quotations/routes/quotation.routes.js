import { Router } from 'express';
import authenticateUser from '../../../middleware/auth.middleware.js';
import { requirePlatformRole } from '../../../middleware/role.middleware.js';
import {
    validateAcceptRejectDecision,
    validateCreateQuotation,
    validateQuotationId,
    validateQuotationIdParam,
    validateRevision,
    validateRfqIdParam,
    validateSupplierOrganizationQuery,
    validateVersionId,
    validateVersionPatch
} from '../validators/quotation.validator.js';
import {
    acceptQuotationVersion,
    compareRfqQuotations,
    createQuotation,
    getMyQuotationForRfq,
    createQuotationRevision,
    getQuotation,
    getQuotationVersions,
    getRfqQuotationDecisions,
    listRfqQuotations,
    patchQuotationVersion,
    rejectQuotationVersion,
    submitQuotationVersion,
    withdrawQuotationVersion
} from '../controllers/quotation.controller.js';

const quotationRouter = Router();

quotationRouter.post(
    '/rfqs/:id/quotations',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateRfqIdParam,
    validateCreateQuotation,
    createQuotation
);

quotationRouter.get(
    '/rfqs/:id/quotations/mine',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateRfqIdParam,
    validateSupplierOrganizationQuery,
    getMyQuotationForRfq
);

quotationRouter.get(
    '/quotations/:id',
    authenticateUser,
    validateQuotationId,
    getQuotation
);

quotationRouter.get(
    '/quotations/:id/versions',
    authenticateUser,
    validateQuotationId,
    getQuotationVersions
);

quotationRouter.post(
    '/quotations/:id/versions',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateQuotationId,
    validateRevision,
    createQuotationRevision
);

quotationRouter.patch(
    '/quotations/:id/versions/:versionId',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateQuotationId,
    validateVersionId,
    validateVersionPatch,
    patchQuotationVersion
);

quotationRouter.post(
    '/quotations/:id/versions/:versionId/submit',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateQuotationId,
    validateVersionId,
    submitQuotationVersion
);

quotationRouter.post(
    '/quotations/:id/versions/:versionId/withdraw',
    authenticateUser,
    requirePlatformRole('supplier'),
    validateQuotationId,
    validateVersionId,
    withdrawQuotationVersion
);

quotationRouter.get(
    '/rfqs/:id/quotations',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqIdParam,
    listRfqQuotations
);

quotationRouter.get(
    '/rfqs/:id/quotations/compare',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqIdParam,
    compareRfqQuotations
);

quotationRouter.post(
    '/rfqs/:id/quotations/:quotationId/accept',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqIdParam,
    validateQuotationIdParam,
    validateAcceptRejectDecision,
    acceptQuotationVersion
);

quotationRouter.post(
    '/rfqs/:id/quotations/:quotationId/reject',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqIdParam,
    validateQuotationIdParam,
    validateAcceptRejectDecision,
    rejectQuotationVersion
);

quotationRouter.get(
    '/rfqs/:id/quotation-decisions',
    authenticateUser,
    requirePlatformRole('buyer'),
    validateRfqIdParam,
    getRfqQuotationDecisions
);

export default quotationRouter;
