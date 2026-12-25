import express from 'express';

import healthRoutes from '../modules/health/routes/health.routes.js';

import authRouter from '../modules/auth/routes/auth.routes.js';
import userRouter from '../modules/users/routes/user.routes.js';
import organizationRouter from '../modules/organizations/routes/organization.routes.js';
import productRouter from '../modules/products/routes/product.routes.js';
import supplierRouter from '../modules/suppliers/routes/supplier.routes.js';
import rfqRouter from '../modules/rfqs/routes/rfq.routes.js';
import purchaseOrderRouter from '../modules/purchase-orders/routes/purchase-order.routes.js';
import quotationRouter from '../modules/quotations/routes/quotation.routes.js';

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/organizations', organizationRouter);
router.use('/products', productRouter);
router.use('/suppliers', supplierRouter);
router.use('/purchase-orders', purchaseOrderRouter);

// RFQ routes contain both /rfqs and /organizations paths
router.use('/', rfqRouter);
router.use('/', quotationRouter);

export default router;
