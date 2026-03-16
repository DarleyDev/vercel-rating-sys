const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const User = require('../models/User');
const Employee = require('../models/Employee');

describe('Employees API', () => {
  let authToken;
  let adminToken;

  beforeAll(async () => {
    const mongoUri = process.env.MONGO_TEST_URI || 'mongodb://localhost:27017/employee_rating_test';
    await mongoose.connect(mongoUri);
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Employee.deleteMany({});

    // Create test users
    const employeeUser = new User({
      username: 'employee',
      password: 'password123',
      role: 'employee'
    });
    await employeeUser.save();

    const adminUser = new User({
      username: 'admin',
      password: 'admin123',
      role: 'admin'
    });
    await adminUser.save();

    // Get tokens
    const employeeLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'employee', password: 'password123' });
    authToken = employeeLogin.body.token;

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('GET /api/employees', () => {
    beforeEach(async () => {
      // Create test employees
      const employees = [
        { name: 'John Doe', position: 'Developer', department: 'IT' },
        { name: 'Jane Smith', position: 'Manager', department: 'HR' },
        { name: 'Bob Johnson', position: 'Designer', department: 'Creative' }
      ];

      for (const emp of employees) {
        const employee = new Employee(emp);
        await employee.save();
      }
    });

    it('should get all employees with authentication', async () => {
      const response = await request(app)
        .get('/api/employees')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveLength(3);
      expect(response.body[0]).toHaveProperty('name');
      expect(response.body[0]).toHaveProperty('position');
      expect(response.body[0]).toHaveProperty('department');
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .get('/api/employees')
        .expect(401);

      expect(response.body.message).toContain('No token provided');
    });
  });

  describe('POST /api/employees', () => {
    it('should create new employee with admin rights', async () => {
      const employeeData = {
        name: 'Alice Brown',
        position: 'QA Engineer',
        department: 'IT'
      };

      const response = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(employeeData)
        .expect(201);

      expect(response.body.name).toBe(employeeData.name);
      expect(response.body.position).toBe(employeeData.position);
      expect(response.body.department).toBe(employeeData.department);
      expect(response.body).toHaveProperty('averageRating', 0);
    });

    it('should return 403 for non-admin user', async () => {
      const employeeData = {
        name: 'Alice Brown',
        position: 'QA Engineer',
        department: 'IT'
      };

      const response = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${authToken}`)
        .send(employeeData)
        .expect(403);

      expect(response.body.message).toContain('Access denied');
    });

    it('should return validation error for missing required fields', async () => {
      const response = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          position: 'QA Engineer'
          // missing name
        })
        .expect(400);

      expect(response.body.message).toContain('required');
    });
  });

  describe('PUT /api/employees/:id', () => {
    let employeeId;

    beforeEach(async () => {
      const employee = new Employee({
        name: 'John Doe',
        position: 'Developer',
        department: 'IT'
      });
      const savedEmployee = await employee.save();
      employeeId = savedEmployee._id;
    });

    it('should update employee with admin rights', async () => {
      const updateData = {
        name: 'John Updated',
        position: 'Senior Developer',
        department: 'Engineering'
      };

      const response = await request(app)
        .put(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.name).toBe(updateData.name);
      expect(response.body.position).toBe(updateData.position);
      expect(response.body.department).toBe(updateData.department);
    });

    it('should return 404 for non-existent employee', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const updateData = { name: 'Updated Name' };

      const response = await request(app)
        .put(`/api/employees/${fakeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(404);

      expect(response.body.message).toContain('not found');
    });

    it('should return 403 for non-admin user', async () => {
      const updateData = { name: 'Updated Name' };

      const response = await request(app)
        .put(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(403);

      expect(response.body.message).toContain('Access denied');
    });
  });

  describe('DELETE /api/employees/:id', () => {
    let employeeId;

    beforeEach(async () => {
      const employee = new Employee({
        name: 'John Doe',
        position: 'Developer',
        department: 'IT'
      });
      const savedEmployee = await employee.save();
      employeeId = savedEmployee._id;
    });

    it('should delete employee with admin rights', async () => {
      const response = await request(app)
        .delete(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.message).toContain('deleted successfully');

      // Verify employee is deleted
      const deletedEmployee = await Employee.findById(employeeId);
      expect(deletedEmployee).toBeNull();
    });

    it('should return 404 for non-existent employee', async () => {
      const fakeId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .delete(`/api/employees/${fakeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.message).toContain('not found');
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .delete(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(403);

      expect(response.body.message).toContain('Access denied');
    });
  });
});
