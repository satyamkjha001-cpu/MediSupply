import app from './app.js';
import env from './config/env.js';
import dbPool from './config/database.js';

import cookieParser from 'cookie-parser';


const PORT = env.PORT;

let server;

async function startServer() {
    try {
        // Verify database connectivity before accepting requests.
        await dbPool.query('SELECT 1');

        console.log('PostgreSQL connection established');

        // Start the HTTP server.
        server = app.listen(PORT, () => {
            console.log(
                `Server running in ${env.NODE_ENV} mode on port ${PORT}`
            );
        });

        // Handle server-level errors.
        server.on('error', (error) => {
            console.error('HTTP server error:', error);
            process.exitCode = 1;
        });

    } catch (error) {
        console.error('Application startup failed:', error);

        await dbPool.end();
        process.exitCode = 1;
    }
}

async function shutdown(signal) {
    console.log(`${signal} received. Shutting down gracefully...`);

    try {
        // Stop accepting new HTTP requests.
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
            });
        }

        // Close PostgreSQL connections.
        await dbPool.end();

        console.log('Application shut down successfully');
        process.exitCode = 0;

    } catch (error) {
        console.error('Error during shutdown:', error);
        process.exitCode = 1;
    }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
