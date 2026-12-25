import ApiResponse from '../../../utils/api-response.js';
import {
    getPurchaseOrderService,
    listPurchaseOrdersService
} from '../services/purchase-order.service.js';

export const listPurchaseOrders = async (req, res, next) => {
    try {
        const result = await listPurchaseOrdersService(
            req.user.id,
            req.user.platform_role,
            { page: req.query.page, limit: req.query.limit }
        );
        return res.status(200).json({
            ...new ApiResponse(
                200,
                'Purchase orders retrieved successfully.',
                result.orders
            ),
            pagination: result.pagination
        });
    } catch (error) {
        next(error);
    }
};

export const getPurchaseOrder = async (req, res, next) => {
    try {
        const order = await getPurchaseOrderService(
            req.params.id,
            req.user.id,
            req.user.platform_role
        );
        return res.status(200).json(
            new ApiResponse(
                200,
                'Purchase order retrieved successfully.',
                order
            )
        );
    } catch (error) {
        next(error);
    }
};
