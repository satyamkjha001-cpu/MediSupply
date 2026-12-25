import express from 'express';
import getHealth from '../controllers/health.controller.js';

// Create a new router instance.
const router = express.Router();

// Define a route for the health check endpoint.
// When a GET request is made to /api/health, the getHealth controller function will be executed.
router.get('/', getHealth);

// Export the router to be used in the main application.
export default router;