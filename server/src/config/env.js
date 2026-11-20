import dot1env from 'dotenv';
dot1env.config();

export const env = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || 'mongodb://localhost:27017/myapp',
  //JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret',
  // Add other environment variables as needed
};

export default env;