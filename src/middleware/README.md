# Authentication Middleware

## Overview

The authentication middleware provides JWT token verification for protected API routes. It validates tokens from the Authorization header and attaches user information to the request object.

## Usage

### Basic Usage

```typescript
import express from 'express';
import { authenticate, AuthenticatedRequest } from './middleware/auth';

const app = express();

// Apply to specific routes
app.get('/api/transactions', authenticate, (req: AuthenticatedRequest, res) => {
  // Access authenticated user information
  const userId = req.user?.userId;
  const email = req.user?.email;
  
  // Your route logic here
  res.json({ message: 'Protected route', userId });
});

// Apply to all routes in a router
const protectedRouter = express.Router();
protectedRouter.use(authenticate);

protectedRouter.get('/profile', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});
```

### Request Format

Clients must include a valid JWT token in the Authorization header:

```
Authorization: Bearer <jwt-token>
```

### Response Format

#### Success
When authentication succeeds, the middleware:
- Attaches user information to `req.user`
- Calls `next()` to continue to the route handler

#### Failure
When authentication fails, the middleware returns a 401 status with:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Authentication required"
  }
}
```

Error codes:
- `MISSING_TOKEN`: No Authorization header provided
- `INVALID_TOKEN_FORMAT`: Authorization header is not in "Bearer <token>" format
- `INVALID_TOKEN`: Token is invalid, expired, or malformed

## Requirements

Implements the following requirements:
- **11.4**: Validates JWT tokens and creates authenticated sessions
- **11.6**: Terminates invalid sessions by rejecting invalid tokens

## Type Safety

The middleware exports an `AuthenticatedRequest` type that extends Express's `Request` type:

```typescript
interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}
```

Use this type in your route handlers to access user information with full type safety.
