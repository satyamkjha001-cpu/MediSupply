import { Router } from 'express';

import { authenticateUser } from '../../../middleware/auth.middleware.js';
import {
    getPurchaseOrder,
    listPurchaseOrders
} from '../controllers/purchase-order.controller.js';
import { validatePurchaseOrderId } from '../validators/purchase-order.validator.js';

const purchaseOrderRouter = Router();

// Read-only: orders are created by accepting a quotation. Which orders a user
// may see is decided in the queries.
purchaseOrderRouter.get('/', authenticateUser, listPurchaseOrders);
purchaseOrderRouter.get(
    '/:id',
    authenticateUser,
    validatePurchaseOrderId,
    getPurchaseOrder
);

export default purchaseOrderRouter;
