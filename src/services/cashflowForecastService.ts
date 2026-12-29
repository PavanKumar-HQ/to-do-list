import type { CreditCardItem, RecurringExpenseItem } from '../types';
import { getTodayDateString, getOffsetDateString, parseLocalDate } from '../utils/dates';

export interface CashflowForecastInput {
  monthlyIncomeMinor: number;
  monthlySpentMinor: number;
  recurringExpenses: RecurringExpenseItem[];
  creditCards: CreditCardItem[];
  todayStr?: string;
}

export interface UpcomingBillItem {
  id: string;
  title: string;
  amountMinor: number;
  dueLabel: string;
  kind: 'recurring' | 'credit_card';
}

export interface CashflowForecastResult {
  upcomingBillsMinor: number;
  remainingDiscretionaryMinor: number;
  daysLeftInMonth: number;
  dailySafeToSpendMinor: number;
  status: 'healthy' | 'tight' | 'overspent';
  upcomingItems: UpcomingBillItem[];
}

/**
 * Computes a 30-day "Safe-to-Spend" cashflow forecast from monthly income,
 * month-to-date spending, active recurring bills due within 30 days, and
 * outstanding credit card balances.
 */
export function calculateSafeToSpendForecast(input: CashflowForecastInput): CashflowForecastResult {
  const todayStr = input.todayStr || getTodayDateString();
  const todayDate = parseLocalDate(todayStr);
  const horizonStr = getOffsetDateString(30, todayDate);

  const daysInMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
  const daysLeftInMonth = Math.max(1, daysInMonth - todayDate.getDate() + 1);

  const upcomingItems: UpcomingBillItem[] = [];
  let upcomingBillsMinor = 0;

  for (const rec of input.recurringExpenses) {
    if (rec.deletedAt || !rec.isActive) continue;
    if (rec.nextDueDate >= todayStr && rec.nextDueDate <= horizonStr) {
      upcomingBillsMinor += rec.amountMinor;
      upcomingItems.push({
        id: rec.id,
        title: rec.title,
        amountMinor: rec.amountMinor,
        dueLabel: rec.nextDueDate,
        kind: 'recurring'
      });
    }
  }

  for (const card of input.creditCards) {
    if (card.deletedAt || card.currentBalanceMinor <= 0) continue;
    upcomingBillsMinor += card.currentBalanceMinor;
    upcomingItems.push({
      id: card.id,
      title: `${card.cardName} bill`,
      amountMinor: card.currentBalanceMinor,
      dueLabel: `Due day ${card.paymentDueDay}`,
      kind: 'credit_card'
    });
  }

  const remainingDiscretionaryMinor =
    input.monthlyIncomeMinor - input.monthlySpentMinor - upcomingBillsMinor;

  const dailySafeToSpendMinor =
    remainingDiscretionaryMinor > 0
      ? Math.floor(remainingDiscretionaryMinor / daysLeftInMonth)
      : 0;

  let status: CashflowForecastResult['status'] = 'healthy';
  if (remainingDiscretionaryMinor <= 0) {
    status = 'overspent';
  } else if (
    input.monthlyIncomeMinor > 0 &&
    remainingDiscretionaryMinor < input.monthlyIncomeMinor * 0.15
  ) {
    status = 'tight';
  }

  return {
    upcomingBillsMinor,
    remainingDiscretionaryMinor,
    daysLeftInMonth,
    dailySafeToSpendMinor,
    status,
    upcomingItems
  };
}
