import { Request, Response, NextFunction } from 'express';
import authService from '../services/authService';

// Extend Express Request type to include user information
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

/**
 * Authentication middleware for JWT verification
 * Validates JWT tokens from Authorization header and attaches user info to request
 * Requirements: 11.4, 11.6
 */
export const authenticate = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({
        error: {
          code: 'MISSING_TOKEN',
          message: 'Authentication required',
        },
      });
      return;
    }

    // Check for Bearer token format
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      res.status(401).json({
        error: {
          code: 'INVALID_TOKEN_FORMAT',
          message: 'Authentication required',
        },
      });
      return;
    }

    const token = parts[1];

    // Verify token using AuthService
    const decoded = authService.verifyToken(token);

    // Attach user information to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
    };

    // Continue to next middleware/route handler
    next();
  } catch (error) {
    // Handle invalid or expired tokens
    res.status(401).json({
      error: {
        code: 'INVALID_TOKEN',
        message: 'Authentication required',
      },
    });
  }
};
