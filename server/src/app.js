
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import routes from './routes/index.routes.js';
import env from './config/env.js';

import notFoundHandler from './middleware/not-found.middleware.js';
import errorHandler from './middleware/error.middleware.js';
import csrfProtection from './middleware/csrf.middleware.js';
import AppError from './utils/app-error.js';

// Order matters: security headers and CORS, body and cookie parsing, CSRF,
// logging, routes, then the 404 and error handlers last.
const app = express();

// Decides whose X-Forwarded-For header is believed when working out req.ip.
app.set(
    'trust proxy',
    env.TRUSTED_PROXIES === 'none' ? false : env.TRUSTED_PROXIES
);

// Security middleware
app.use(helmet());

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || origin === env.FRONTEND_ORIGIN) {
            return callback(null, true);
        }

        return callback(new AppError(
            'The request origin is not trusted.',
            403,
            'UNTRUSTED_ORIGIN'
        ));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    optionsSuccessStatus: 204
}));

// Request parsing
app.use(express.json());

app.use(cookieParser());

// Double-submit CSRF protection applies only to authenticated mutations.
// The CSRF token is never logged or accepted from Authorization headers.
app.use(csrfProtection);

// Request logging
app.use(morgan('dev'));


// Application routes
app.use('/api', routes);

// Handle undefined routes
app.use(notFoundHandler);

// Centralized error handling
app.use(errorHandler);

export default app;
