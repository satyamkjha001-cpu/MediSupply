import { Pool } from 'pg';

import env from './env.js';

// Create a new PostgreSQL connection pool using the DATABASE_URL from environment variables.
const dbPool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20, // Maximum number of clients in the pool 
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return an error after 2 seconds if connection could not be established
  maxUses: 750, // Maximum number of times a client can be reused before being closed
});

dbPool.on('connect', () => {
  console.log('Connected to the PostgreSQL database');
});

dbPool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// Export the database pool for use in other parts of the application.
export default dbPool;