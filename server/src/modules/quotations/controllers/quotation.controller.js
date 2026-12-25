import ApiResponse from '../../../utils/api-response.js';
import {
    acceptQuotationVersionService,
    compareRfqQuotationsService,
    createQuotationRevisionService,
    createQuotationService,
    getQuotationService,
    getQuotationVersionsService,
    getSupplierQuotationForRfqService,
    getRfqQuotationDecisionsService,
    listRfqQuotationsService,
    patchQuotationVersionService,
    rejectQuotationVersionService,
    submitQuotationVersionService,
    withdrawQuotationVersionService
} from '../services/quotation.service.js';

export const createQuotation = async (req, res, next) => {
    try {
        const quotation = await createQuotationService(
            req.params.id,
            req.user.id,
            req.body.supplier_organization_id,
            req.body
        );
        return res.status(201).json(
            new ApiResponse(201, 'Quotation created successfully.', quotation)
        );
    } catch (error) {
        next(error);
    }
};

export const getQuotation = async (req, res, next) => {
    try {
        const quotation = await getQuotationService(
            req.params.id,
            req.user.id,
            req.user.platform_role
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation retrieved successfully.', quotation)
        );
    } catch (error) {
        next(error);
    }
};

export const getMyQuotationForRfq = async (req, res, next) => {
    try {
        const quotation = await getSupplierQuotationForRfqService(
            req.params.id,
            req.user.id,
            req.query.supplier_organization_id
        );
        return res.status(200).json(
            new ApiResponse(200, 'Supplier quotation retrieved successfully.', quotation)
        );
    } catch (error) {
        next(error);
    }
};

export const getQuotationVersions = async (req, res, next) => {
    try {
        const versions = await getQuotationVersionsService(
            req.params.id,
            req.user.id,
            req.user.platform_role
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation versions retrieved successfully.', versions)
        );
    } catch (error) {
        next(error);
    }
};

export const createQuotationRevision = async (req, res, next) => {
    try {
        const version = await createQuotationRevisionService(
            req.params.id,
            req.user.id,
            req.body
        );
        return res.status(201).json(
            new ApiResponse(201, 'Quotation revision created successfully.', version)
        );
    } catch (error) {
        next(error);
    }
};

export const patchQuotationVersion = async (req, res, next) => {
    try {
        const version = await patchQuotationVersionService(
            req.params.id,
            req.params.versionId,
            req.user.id,
            req.body
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation draft updated successfully.', version)
        );
    } catch (error) {
        next(error);
    }
};

export const submitQuotationVersion = async (req, res, next) => {
    try {
        const version = await submitQuotationVersionService(
            req.params.id,
            req.params.versionId,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation submitted successfully.', version)
        );
    } catch (error) {
        next(error);
    }
};

export const withdrawQuotationVersion = async (req, res, next) => {
    try {
        const version = await withdrawQuotationVersionService(
            req.params.id,
            req.params.versionId,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation withdrawn successfully.', version)
        );
    } catch (error) {
        next(error);
    }
};

export const listRfqQuotations = async (req, res, next) => {
    try {
        const quotations = await listRfqQuotationsService(
            req.params.id,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ quotations retrieved successfully.', quotations)
        );
    } catch (error) {
        next(error);
    }
};

export const compareRfqQuotations = async (req, res, next) => {
    try {
        const quotations = await compareRfqQuotationsService(
            req.params.id,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'RFQ quotation comparison retrieved successfully.', quotations)
        );
    } catch (error) {
        next(error);
    }
};

export const acceptQuotationVersion = async (req, res, next) => {
    try {
        const result = await acceptQuotationVersionService(
            req.params.id,
            req.params.quotationId,
            req.body.quotation_version_id,
            req.user.id,
            req.body.reason
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation accepted successfully.', result)
        );
    } catch (error) {
        next(error);
    }
};

export const rejectQuotationVersion = async (req, res, next) => {
    try {
        const decision = await rejectQuotationVersionService(
            req.params.id,
            req.params.quotationId,
            req.body.quotation_version_id,
            req.user.id,
            req.body.reason
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation rejected successfully.', decision)
        );
    } catch (error) {
        next(error);
    }
};

export const getRfqQuotationDecisions = async (req, res, next) => {
    try {
        const decisions = await getRfqQuotationDecisionsService(
            req.params.id,
            req.user.id
        );
        return res.status(200).json(
            new ApiResponse(200, 'Quotation decisions retrieved successfully.', decisions)
        );
    } catch (error) {
        next(error);
    }
};
