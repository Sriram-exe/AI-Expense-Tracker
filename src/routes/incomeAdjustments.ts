import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import pool from '../db/config';

const router = Router();
router.use(authenticate);

/**
 * POST /api/income-adjustments
 * Add extra income (bonus, freelance, etc.) for the current month
 */
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { amount, label } = req.body;

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Amount must be a positive number' } });
      return;
    }

    // Store as first day of current month
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

    const result = await pool.query(
      `INSERT INTO income_adjustments (user_id, amount, label, month)
       VALUES ($1, $2, $3, $4)
       RETURNING id, amount, label, month, created_at`,
      [userId, parseFloat(amount), label || 'Bonus', month]
    );

    res.status(201).json({ adjustment: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add income adjustment' } });
  }
});

/**
 * GET /api/income-adjustments?month=YYYY-MM
 * Get all extra income entries for a given month (defaults to current month)
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const monthParam = req.query.month as string | undefined;

    let month: string;
    if (monthParam) {
      month = `${monthParam}-01`;
    } else {
      const now = new Date();
      month = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    }

    const result = await pool.query(
      `SELECT id, amount, label, month, created_at
       FROM income_adjustments
       WHERE user_id = $1 AND month = $2
       ORDER BY created_at DESC`,
      [userId, month]
    );

    const total = result.rows.reduce((sum: number, r: any) => sum + parseFloat(r.amount), 0);

    res.status(200).json({ adjustments: result.rows, total });
  } catch (error) {
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch income adjustments' } });
  }
});

/**
 * DELETE /api/income-adjustments/:id
 */
router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM income_adjustments WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, userId]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Adjustment not found' } });
      return;
    }

    res.status(200).json({ message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete adjustment' } });
  }
});

export default router;
