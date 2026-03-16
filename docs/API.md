# API Documentation

## Employee Rating System API

### Base URL
```
http://localhost:5000/api
```

### Authentication
All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

## Endpoints

### Authentication

#### POST /auth/register
Register a new user.

**Request Body:**
```json
{
  "username": "string",
  "password": "string",
  "role": "admin|manager|employee"
}
```

**Response:**
```json
{
  "token": "jwt_token",
  "user": {
    "_id": "user_id",
    "username": "string",
    "role": "string"
  }
}
```

#### POST /auth/login
Authenticate user and return JWT token.

**Request Body:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Response:**
```json
{
  "token": "jwt_token",
  "user": {
    "_id": "user_id",
    "username": "string",
    "role": "string"
  }
}
```

#### GET /auth/verify
Verify JWT token and return user information.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "user": {
    "_id": "user_id",
    "username": "string",
    "role": "string"
  }
}
```

### Employees

#### GET /employees
Get all employees.

**Authentication Required:** Yes

**Response:**
```json
[
  {
    "_id": "employee_id",
    "name": "string",
    "position": "string",
    "department": "string",
    "averageRating": "number",
    "ratings": ["rating_id"],
    "createdAt": "date",
    "updatedAt": "date"
  }
]
```

#### GET /employees/:id
Get employee by ID.

**Authentication Required:** Yes

**Response:**
```json
{
  "_id": "employee_id",
  "name": "string",
  "position": "string",
  "department": "string",
  "averageRating": "number",
  "ratings": ["rating_id"],
  "createdAt": "date",
  "updatedAt": "date"
}
```

#### POST /employees
Create new employee.

**Authentication Required:** Admin role

**Request Body:**
```json
{
  "name": "string",
  "position": "string",
  "department": "string"
}
```

#### PUT /employees/:id
Update employee information.

**Authentication Required:** Admin role

**Request Body:**
```json
{
  "name": "string",
  "position": "string",
  "department": "string"
}
```

#### DELETE /employees/:id
Delete employee.

**Authentication Required:** Admin role

### Criteria

#### GET /criteria
Get all evaluation criteria.

**Authentication Required:** Yes

**Response:**
```json
[
  {
    "_id": "criteria_id",
    "name": "string",
    "weight": "number",
    "description": "string"
  }
]
```

#### POST /criteria
Create new evaluation criteria.

**Authentication Required:** Admin role

**Request Body:**
```json
{
  "name": "string",
  "weight": "number",
  "description": "string"
}
```

#### PUT /criteria/:id
Update evaluation criteria.

**Authentication Required:** Admin role

#### DELETE /criteria/:id
Delete evaluation criteria.

**Authentication Required:** Admin role

### Ratings

#### GET /ratings
Get all ratings.

**Authentication Required:** Yes

#### GET /ratings/employee/:id
Get ratings for specific employee.

**Authentication Required:** Yes

#### POST /ratings
Create new rating.

**Authentication Required:** Yes

**Request Body:**
```json
{
  "employee": "employee_id",
  "criteria": "criteria_id",
  "score": "number (1-10)",
  "reviewer": "string",
  "period": "date (optional)"
}
```

### Analytics

#### GET /analytics/departments
Get department statistics.

**Authentication Required:** Yes

**Response:**
```json
[
  {
    "_id": "department_name",
    "count": "number",
    "avgRating": "number",
    "employees": ["employee_objects"]
  }
]
```

#### GET /analytics/trends
Get rating trends over time.

**Authentication Required:** Yes

**Query Parameters:**
- `period`: `daily|weekly|monthly` (default: monthly)
- `employeeId`: specific employee ID (optional)

#### GET /analytics/top-performers
Get top performing employees.

**Authentication Required:** Yes

**Query Parameters:**
- `limit`: number of results (default: 10)
- `department`: filter by department (optional)

#### GET /analytics/criteria-analysis
Get criteria performance analysis.

**Authentication Required:** Yes

#### GET /analytics/performance-distribution
Get employee performance distribution.

**Authentication Required:** Yes

#### GET /analytics/improvement-suggestions
Get improvement suggestions for employee.

**Authentication Required:** Yes

**Query Parameters:**
- `employeeId`: employee ID (required)

### Reports

#### GET /reports/employee/:id
Generate employee report.

**Authentication Required:** Yes

**Query Parameters:**
- `format`: `json|pdf` (default: json)

#### GET /reports/department/:name
Generate department report.

**Authentication Required:** Yes

**Query Parameters:**
- `period`: `monthly|quarterly|yearly` (default: monthly)

#### GET /reports/company-summary
Get company-wide summary.

**Authentication Required:** Yes

#### GET /reports/export/csv
Export data to CSV.

**Authentication Required:** Yes

**Query Parameters:**
- `type`: `employees|ratings` (default: employees)

### Seed

#### POST /seed
Populate database with sample data.

**Authentication Required:** Admin role

## Error Responses

All endpoints return appropriate HTTP status codes:

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

Error response format:
```json
{
  "message": "Error description"
}
```

## Rate Limiting

API endpoints are rate-limited to 100 requests per 15 minutes per IP address.

## Security

- Passwords are hashed using bcrypt
- JWT tokens expire after 7 days
- CORS is configured for frontend access
- Input validation is implemented
- SQL injection protection via Mongoose
