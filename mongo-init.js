// MongoDB initialization script (idempotent)
db = db.getSiblingDB('employee_rating');

function createCollectionIfNotExists(name, options) {
  if (!db.getCollectionNames().includes(name)) {
    db.createCollection(name, options || {});
  }
}

// Create collections with validation
createCollectionIfNotExists('users', {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["username", "password", "role"],
      properties: {
        username: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        password: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        role: {
          enum: ["admin", "manager", "employee"],
          description: "must be one of the specified roles"
        }
      }
    }
  }
});

createCollectionIfNotExists('employees', {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name"],
      properties: {
        _id: { bsonType: "objectId" },
        name: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        position: {
          bsonType: "string",
          description: "optional position"
        },
        department: {
          bsonType: "string",
          description: "optional department"
        },
        averageRating: {
          bsonType: "double",
          minimum: 0,
          maximum: 10,
          description: "must be a number between 0 and 10"
        },
        ratings: {
          bsonType: "array",
          description: "Mongoose refs"
        },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" },
        __v: { bsonType: "int" }
      },
      additionalProperties: true
    }
  }
});

createCollectionIfNotExists('criteria', {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "weight"],
      properties: {
        name: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        weight: {
          bsonType: "double",
          minimum: 0,
          maximum: 1,
          description: "must be a number between 0 and 1"
        },
        description: {
          bsonType: "string",
          description: "optional description"
        },
        department: { bsonType: "string" },
        norm: { bsonType: ["double", "int"] },
        normUnit: { bsonType: "string" },
        normDirection: { enum: ["more", "less"] }
      },
      additionalProperties: true
    }
  }
});

createCollectionIfNotExists('ratings', {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["employee", "criteria", "score"],
      properties: {
        _id: { bsonType: "objectId" },
        employee: { bsonType: "objectId" },
        criteria: { bsonType: "objectId" },
        score: { bsonType: ["double", "int"], minimum: 1, maximum: 10 },
        reviewer: { bsonType: "string" },
        period: { bsonType: "date" },
        __v: { bsonType: "int" }
      },
      additionalProperties: true
    }
  }
});

// Create indexes for better performance
db.users.createIndex({ "username": 1 }, { unique: true });
db.employees.createIndex({ "department": 1 });
db.employees.createIndex({ "averageRating": -1 });
db.criteria.createIndex({ "name": 1 }, { unique: true });
db.ratings.createIndex({ "employee": 1 });
db.ratings.createIndex({ "criteria": 1 });
db.ratings.createIndex({ "period": 1 });
db.ratings.createIndex({ "employee": 1, "criteria": 1, "period": 1 });

print("Database initialized successfully");
