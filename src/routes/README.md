# API Routes

## Authentication Routes (`/api/auth`)

### POST /api/auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "Password123"
}
```

**Success Response (201):**
```json
{
  "userId": "123e4567-e89b-12d3-a456-426614174000",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400 Bad Request`: Missing fields or validation errors
- `409 Conflict`: Email already registered

**Requirements:** 11.1, 11.2, 11.3

---

### POST /api/auth/login
Authenticate an existing user.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "Password123"
}
```

**Success Response (200):**
```json
{
  "userId": "123e4567-e89b-12d3-a456-426614174000",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400 Bad Request`: Missing email or password
- `401 Unauthorized`: Invalid credentials

**Requirements:** 11.4, 11.5

---

### POST /api/auth/logout
Logout the current user and invalidate their session.

**Headers:**
```
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid token

**Requirements:** 11.6

---

## Password Requirements

Passwords must meet the following criteria:
- Minimum 8 characters
- At least one letter (a-z, A-Z)
- At least one number (0-9)

## Authentication

Protected routes require a JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

Tokens are valid for 24 hours after issuance.
