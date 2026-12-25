import { badRequest } from '../../../utils/error.utils.js';
import { isValidPositiveId } from '../../../utils/validation.utils.js';

export const validatePurchaseOrderId = (req, res, next) => {
    if (!isValidPositiveId(req.params.id)) {
        return next(
            badRequest(
                'Invalid purchase order ID.',
                'INVALID_PURCHASE_ORDER_ID'
            )
        );
    }
    next();
};
