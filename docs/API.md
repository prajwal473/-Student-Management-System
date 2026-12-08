# Student Management REST API — Reference Documentation

Base URL (local development): `http://localhost:3001`

All JSON error responses follow a consistent format:

```json
{
  "status": "error",
  "message": "Descriptive error message"
}
```

Field-level validation errors (`400`) may also include an `errors` array:

```json
{
  "status": "error",
  "message": "Student name is required",
  "errors": [
    {
      "field": "name",
      "message": "Student name is required"
    }
  ]
}
```

### Authentication Header Format

All protected endpoints under `/api/students` require a JWT issued by `/api/auth/register` or `/api/auth/login`:

```http
Authorization: Bearer <your_jwt_token>
```

---

## Health

### `GET /health`

Verifies that the Express server is running. Excluded from API rate limiting.

- **Authentication**: Not required
- **Request Parameters**: None
- **Success Response (`200 OK`)**:

```json
{
  "status": "ok"
}
```

---

## Authentication

Rate limited to **10 requests per 15 minutes** per IP independently on `/api/auth/register` and `/api/auth/login` (in addition to the general `/api` limit of **100 requests per 15 minutes**).

### `POST /api/auth/register`

Registers a new user, hashes the password with `bcryptjs`, stores the user in MongoDB, and returns a signed JWT.

- **Authentication**: Not required
- **Request Body (`application/json`)**:

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Non-empty string, trimmed |
| `email` | `string` | Yes | Valid email format, lowercased, unique |
| `password` | `string` | Yes | Minimum `8` characters |

```json
{
  "name": "Student Admin",
  "email": "admin@example.com",
  "password": "StrongPassword123"
}
```

- **Success Response (`201 Created`)**:

```json
{
  "status": "success",
  "token": "<jwt_token>",
  "user": {
    "_id": "6755d1a9c4e2b81f9041a101",
    "name": "Student Admin",
    "email": "admin@example.com",
    "createdAt": "2026-12-08T16:30:00.000Z",
    "updatedAt": "2026-12-08T16:30:00.000Z"
  }
}
```

- **Common Error Responses**:
  - `400 Bad Request`: Empty body, missing required fields, invalid email format, password shorter than 8 characters, or prohibited NoSQL operator keys.
  - `409 Conflict`: `{ "status": "error", "message": "An account with this email already exists" }`
  - `413 Payload Too Large`: Request body exceeds `16kb`.
  - `429 Too Many Requests`: `{ "status": "error", "message": "Too many authentication attempts. Please try again later." }`
  - `500 Internal Server Error`: `{ "status": "error", "message": "Internal Server Error" }`

---

### `POST /api/auth/login`

Authenticates an existing user and returns a signed JWT with safe user details.

- **Authentication**: Not required
- **Request Body (`application/json`)**:

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `email` | `string` | Yes | Valid email format |
| `password` | `string` | Yes | Non-empty string |

```json
{
  "email": "admin@example.com",
  "password": "StrongPassword123"
}
```

- **Success Response (`200 OK`)**:

```json
{
  "status": "success",
  "token": "<jwt_token>",
  "user": {
    "_id": "6755d1a9c4e2b81f9041a101",
    "name": "Student Admin",
    "email": "admin@example.com",
    "createdAt": "2026-12-08T16:30:00.000Z",
    "updatedAt": "2026-12-08T16:30:00.000Z"
  }
}
```

- **Common Error Responses**:
  - `400 Bad Request`: Empty body, missing `email` or `password`, invalid email format, or prohibited NoSQL operator keys.
  - `401 Unauthorized`: `{ "status": "error", "message": "Invalid email or password" }` (generic message regardless of whether email exists).
  - `413 Payload Too Large`: Request body exceeds `16kb`.
  - `429 Too Many Requests`: `{ "status": "error", "message": "Too many authentication attempts. Please try again later." }`

---

## Students

All `/api/students` routes require a valid `Authorization: Bearer <your_jwt_token>` header and are covered by the general `/api` rate limiter (**100 requests per 15 minutes** per IP).

Unauthenticated, malformed, invalid, or expired tokens return:

```json
{
  "status": "error",
  "message": "Authentication required. Please provide a Bearer token."
}
```

or:

```json
{
  "status": "error",
  "message": "Invalid or expired authentication token."
}
```

### `GET /api/students`

Retrieves a paginated, sorted, and filtered list of students.

- **Authentication**: Required (`Bearer` JWT)
- **Query Parameters**:

| Parameter | Type | Default | Constraints / Behavior |
| --- | --- | --- | --- |
| `page` | integer string | `1` | Positive integer `>= 1` |
| `limit` | integer string | `10` | Positive integer `1`–`100` |
| `sortBy` | string | `createdAt` | Whitelisted: `name`, `rollNumber`, `email`, `enrolledAt`, `isActive`, `createdAt`, `updatedAt` |
| `order` | string | `desc` | `asc` or `desc` |
| `search` | string | — | Case-insensitive regex-escaped match across `name`, `rollNumber`, or `email` |
| `isActive` | string | — | `"true"` or `"false"` |
| `rollNumber` | string | — | Exact trimmed string match (non-empty) |
| `email` | string | — | Case-insensitive exact email match (non-empty) |

All active filters are combined with MongoDB `$and` logic prior to pagination. Unsupported query parameters, duplicate/array values, dotted keys, or `$`-prefixed operators are rejected with HTTP `400`.

- **Example Request**:

```http
GET /api/students?search=prajwal&isActive=true&page=1&limit=10&sortBy=createdAt&order=desc
Authorization: Bearer <your_jwt_token>
```

- **Success Response (`200 OK`)**:

```json
{
  "status": "success",
  "data": [
    {
      "_id": "6755d201c4e2b81f9041a205",
      "name": "Prajwal Sharma",
      "rollNumber": "STU001",
      "email": "prajwal@example.com",
      "marks": [
        {
          "subject": "Mathematics",
          "score": 94
        }
      ],
      "enrolledAt": "2026-12-08T16:32:01.000Z",
      "isActive": true,
      "createdAt": "2026-12-08T16:32:01.000Z",
      "updatedAt": "2026-12-08T16:32:01.000Z",
      "__v": 0
    }
  ],
  "pagination": {
    "totalRecords": 1,
    "currentPage": 1,
    "pageSize": 10,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

- **Common Error Responses**:
  - `400 Bad Request`: Invalid `page`/`limit` (`<= 0`, non-integer, `> 100`), invalid `sortBy`/`order`, invalid `isActive`, empty `rollNumber`/`email`, unsupported query param, or operator injection attempt.
  - `401 Unauthorized`: Missing, malformed, invalid, or expired Bearer token.
  - `429 Too Many Requests`: Rate limit exceeded.

---

### `POST /api/students`

Creates a new student record.

- **Authentication**: Required (`Bearer` JWT)
- **Request Body (`application/json`)**:

| Field | Type | Required | Constraints / Default |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Non-empty trimmed string |
| `rollNumber` | `string` | No | Non-empty trimmed string, unique (sparse index) |
| `email` | `string` | No | Valid email format, lowercased, unique (sparse index) |
| `marks` | `array` | No | Default `[]`; items `{ "subject": string (non-empty), "score": number >= 0 }` |
| `isActive` | `boolean` | No | Strict boolean; default `true` |
| `enrolledAt` | `string` | No | Valid ISO 8601 date string; default `Date.now` |

```json
{
  "name": "Prajwal Sharma",
  "rollNumber": "STU001",
  "email": "prajwal@example.com",
  "marks": [
    {
      "subject": "Mathematics",
      "score": 94
    }
  ],
  "isActive": true
}
```

- **Success Response (`201 Created`)**:

```json
{
  "_id": "6755d201c4e2b81f9041a205",
  "name": "Prajwal Sharma",
  "rollNumber": "STU001",
  "email": "prajwal@example.com",
  "marks": [
    {
      "subject": "Mathematics",
      "score": 94
    }
  ],
  "enrolledAt": "2026-12-08T16:32:01.000Z",
  "isActive": true,
  "createdAt": "2026-12-08T16:32:01.000Z",
  "updatedAt": "2026-12-08T16:32:01.000Z",
  "__v": 0
}
```

- **Common Error Responses**:
  - `400 Bad Request`: Empty body, missing `name`, invalid `email`, invalid/negative `marks`, non-boolean `isActive`, malformed JSON, or prohibited operator keys.
  - `401 Unauthorized`: Missing or invalid Bearer token.
  - `409 Conflict`: Duplicate `rollNumber` or `email`.
  - `413 Payload Too Large`: Request body exceeds `16kb`.
  - `429 Too Many Requests`: Rate limit exceeded.

---

### `GET /api/students/:id`

Retrieves a single student by MongoDB ObjectId.

- **Authentication**: Required (`Bearer` JWT)
- **Path Parameters**:
  - `id` (`string`, required): 24-character hexadecimal MongoDB ObjectId.
- **Success Response (`200 OK`)**:

```json
{
  "_id": "6755d201c4e2b81f9041a205",
  "name": "Prajwal Sharma",
  "rollNumber": "STU001",
  "email": "prajwal@example.com",
  "marks": [
    {
      "subject": "Mathematics",
      "score": 94
    }
  ],
  "enrolledAt": "2026-12-08T16:32:01.000Z",
  "isActive": true,
  "createdAt": "2026-12-08T16:32:01.000Z",
  "updatedAt": "2026-12-08T16:32:01.000Z",
  "__v": 0
}
```

- **Common Error Responses**:
  - `400 Bad Request`: `{ "status": "error", "message": "Invalid student ID format" }`
  - `401 Unauthorized`: Missing or invalid Bearer token.
  - `404 Not Found`: `{ "status": "error", "message": "Student not found" }`
  - `429 Too Many Requests`: Rate limit exceeded.

---

### `PUT /api/students/:id`

Performs a full update of a student's editable fields. Omitted optional fields (`marks`, `isActive`) are reset to schema defaults (`[]` and `true`).

- **Authentication**: Required (`Bearer` JWT)
- **Path Parameters**:
  - `id` (`string`, required): 24-character hexadecimal MongoDB ObjectId.
- **Request Body (`application/json`)**:
  - Requires `name`, `rollNumber`, and `email`; optionally accepts `marks`, `isActive`, and `enrolledAt`.

```json
{
  "name": "Prajwal Sharma",
  "rollNumber": "STU001",
  "email": "prajwal.updated@example.com",
  "marks": [
    {
      "subject": "Computer Science",
      "score": 98
    }
  ],
  "isActive": false
}
```

- **Success Response (`200 OK`)**: Returns the updated student document.
- **Common Error Responses**:
  - `400 Bad Request`: Invalid ObjectId, empty body, missing `name`/`rollNumber`/`email`, invalid field values, or prohibited operator keys.
  - `401 Unauthorized`: Missing or invalid Bearer token.
  - `404 Not Found`: `{ "status": "error", "message": "Student not found" }`
  - `409 Conflict`: Duplicate `rollNumber` or `email`.
  - `413 Payload Too Large`: Request body exceeds `16kb`.
  - `429 Too Many Requests`: Rate limit exceeded.

---

### `PATCH /api/students/:id`

Partially updates only the editable fields supplied in the request body while preserving all omitted fields.

- **Authentication**: Required (`Bearer` JWT)
- **Path Parameters**:
  - `id` (`string`, required): 24-character hexadecimal MongoDB ObjectId.
- **Request Body (`application/json`)**:
  - Must be non-empty and contain at least one editable field (`name`, `rollNumber`, `email`, `marks`, `isActive`, `enrolledAt`).

```json
{
  "isActive": false
}
```

- **Success Response (`200 OK`)**: Returns the updated student document.
- **Common Error Responses**:
  - `400 Bad Request`: Invalid ObjectId, empty body, no valid editable fields provided, invalid field values, or prohibited operator keys.
  - `401 Unauthorized`: Missing or invalid Bearer token.
  - `404 Not Found`: `{ "status": "error", "message": "Student not found" }`
  - `409 Conflict`: Duplicate `rollNumber` or `email`.
  - `413 Payload Too Large`: Request body exceeds `16kb`.
  - `429 Too Many Requests`: Rate limit exceeded.

---

### `DELETE /api/students/:id`

Permanently deletes a student record by MongoDB ObjectId.

- **Authentication**: Required (`Bearer` JWT)
- **Path Parameters**:
  - `id` (`string`, required): 24-character hexadecimal MongoDB ObjectId.
- **Success Response (`200 OK`)**:

```json
{
  "status": "success",
  "message": "Student deleted successfully",
  "data": {
    "_id": "6755d201c4e2b81f9041a205",
    "name": "Prajwal Sharma",
    "rollNumber": "STU001",
    "email": "prajwal.updated@example.com",
    "marks": [
      {
        "subject": "Computer Science",
        "score": 98
      }
    ],
    "enrolledAt": "2026-12-08T16:32:01.000Z",
    "isActive": false,
    "createdAt": "2026-12-08T16:32:01.000Z",
    "updatedAt": "2026-12-08T16:35:00.000Z",
    "__v": 0
  }
}
```

- **Common Error Responses**:
  - `400 Bad Request`: `{ "status": "error", "message": "Invalid student ID format" }`
  - `401 Unauthorized`: Missing or invalid Bearer token.
  - `404 Not Found`: `{ "status": "error", "message": "Student not found" }`
  - `429 Too Many Requests`: Rate limit exceeded.
