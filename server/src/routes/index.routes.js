import express from 'express';

import healthRoutes from './health.routes.js';

import authRouter from '../modules/auth/auth.routes.js';
import userRouter from '../modules/shared/users/routes/user.routes.js';
import organizationRouter from '../modules/shared/organizations/routes/organization.routes.js';
import productRouter from '../modules/shared/products/routes/product.routes.js';
import supplierRouter from '../modules/supplier/routes/supplier.routes.js';
import rfqRouter from '../modules/rfq/routes/rfq.routes.js';
import quotationRouter from '../modules/quotations/routes/quotation.routes.js';

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/organizations', organizationRouter);
router.use('/products', productRouter);
router.use('/suppliers', supplierRouter);

// RFQ routes contain both /rfqs and /organizations paths
router.use('/', rfqRouter);
router.use('/', quotationRouter);

export default router;
