
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import routes from './routes/index.routes.js';

import notFoundHandler from './middleware/not-found.middleware.js';
import errorHandler from './middleware/error.middleware.js';

const app = express();

// Security middleware
app.use(helmet());
app.use(cors());

// Request parsing
app.use(express.json());

// Request logging
app.use(morgan('dev'));

// Application routes
app.use('/api', routes);

// Handle undefined routes
app.use(notFoundHandler);

// Centralized error handling
app.use(errorHandler);

export default app;
