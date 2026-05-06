import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface SpendingContext {
  totalSpending: number;
  previousMonthSpending: number;
  categoryBreakdown: { name: string; amount: number; percentage: number }[];
  budgets: { categoryName: string; amount: number; spent: number; percentage: number }[];
  savingsGoals: { name: string; target: number; monthlySaved: number; required: number; monthsLeft: number }[];
  topSpendingCategory: string;
  monthOverMonthChange: number;
}

export async function generateAIInsights(context: SpendingContext): Promise<string[]> {
  if (!process.env.GEMINI_API_KEY) return [];

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const prompt = `You are a personal finance AI assistant for an Indian user. Analyze this spending data and give 3-5 short, specific, actionable financial insights in plain English. Be direct, friendly, and use ₹ for currency. Each insight should be 1-2 sentences max.

Spending Data:
- This month's total: ₹${context.totalSpending.toFixed(0)}
- Last month's total: ₹${context.previousMonthSpending.toFixed(0)}
- Month-over-month change: ${context.monthOverMonthChange > 0 ? '+' : ''}${context.monthOverMonthChange.toFixed(1)}%
- Top spending category: ${context.topSpendingCategory}

Category breakdown:
${context.categoryBreakdown.map(c => `  - ${c.name}: ₹${c.amount.toFixed(0)} (${c.percentage.toFixed(1)}%)`).join('\n')}

${context.budgets.length > 0 ? `Budget status:
${context.budgets.map(b => `  - ${b.categoryName}: spent ₹${b.spent.toFixed(0)} of ₹${b.amount.toFixed(0)} (${b.percentage.toFixed(1)}%)`).join('\n')}` : ''}

${context.savingsGoals.length > 0 ? `Savings goals:
${context.savingsGoals.map(g => `  - ${g.name}: saving ₹${g.monthlySaved.toFixed(0)}/month, need ₹${g.required.toFixed(0)}/month, ${g.monthsLeft} months left`).join('\n')}` : ''}

Return ONLY a JSON array of insight strings, no markdown, no explanation. Example format:
["insight 1", "insight 2", "insight 3"]`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Parse the JSON array from response
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const insights = JSON.parse(jsonMatch[0]);
      return Array.isArray(insights) ? insights : [];
    }
    return [];
  } catch (err) {
    console.error('Gemini AI error:', err);
    return [];
  }
}
