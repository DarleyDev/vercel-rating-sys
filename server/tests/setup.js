// Test setup file
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.MONGO_TEST_URI = 'mongodb://localhost:27017/employee_rating_test';

// Increase timeout for database operations
jest.setTimeout(30000);
