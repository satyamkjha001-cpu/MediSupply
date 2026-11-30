import express from 'express';
import healthRoutes from './health.routes.js';
import organizationRouter from '../modules/organizations/organization.routes.js';
import productRouter  from '../modules/products/product.routes.js';
import supplierRouter from '../modules/suppliers/supplier.routes.js';

// Create a new router instance.
const router = express.Router();  

// Mount the health check routes under the /health path.
// Example: /api/health
router.use('/health', healthRoutes);

router.use('/organizations', organizationRouter);

router.use("/products" , productRouter);

router.use('/suppliers', supplierRouter);

// Export the router to be used in the main application.
export default router;