import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../db/config';
import { User, UserRegistration, UserLogin } from '../types/models';

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = '24h';

export interface AuthResponse {
  userId: string;
  token: string;
}

export class AuthService {
  /**
   * Validates password requirements:
   * - Minimum 8 characters
   * - At least one letter
   * - At least one number
   */
  private validatePassword(password: string): { valid: boolean; error?: string } {
    if (password.length < 8) {
      return { valid: false, error: 'Password must be at least 8 characters' };
    }

    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);

    if (!hasLetter || !hasNumber) {
      return { 
        valid: false, 
        error: 'Password must be at least 8 characters with at least one letter and one number' 
      };
    }

    return { valid: true };
  }

  /**
   * Validates email format
   */
  private validateEmail(email: string): { valid: boolean; error?: string } {
    if (!email || email.trim().length === 0) {
      return { valid: false, error: 'Email is required' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { valid: false, error: 'Invalid email format' };
    }

    return { valid: true };
  }

  /**
   * Registers a new user with email and password
   * Requirements: 11.1, 11.2, 11.3
   */
  async register(data: UserRegistration): Promise<AuthResponse> {
    const { email, password } = data;

    // Validate email
    const emailValidation = this.validateEmail(email);
    if (!emailValidation.valid) {
      throw new Error(emailValidation.error);
    }

    // Validate password
    const passwordValidation = this.validatePassword(password);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.error);
    }

    // Check if email already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      throw new Error('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create user
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income, created_at, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id`,
      [email.toLowerCase(), passwordHash, 0]
    );

    const userId = result.rows[0].id;

    // Generate JWT token
    const token = jwt.sign({ userId, email: email.toLowerCase() }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    return { userId, token };
  }

  /**
   * Authenticates a user with email and password
   * Requirements: 11.4, 11.5
   */
  async login(data: UserLogin): Promise<AuthResponse> {
    const { email, password } = data;

    // Validate inputs
    if (!email || !password) {
      throw new Error('Email and password are required');
    }

    // Find user by email
    const result = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = result.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return { userId: user.id, token };
  }

  /**
   * Verifies a JWT token and returns the decoded payload
   * Requirements: 11.4, 11.6
   */
  verifyToken(token: string): { userId: string; email: string } {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string };
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Gets user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    const result = await pool.query(
      `SELECT id, email, password_hash, monthly_income, created_at, updated_at
       FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      monthlyIncome: parseFloat(row.monthly_income),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

export default new AuthService();
