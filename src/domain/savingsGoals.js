import { generateClientUuid } from './monthlyCashflow';
import { isValidIsoDate } from './subscriptions';

const MAX_GOAL_AMOUNT = 100000000;
const VALID_GOAL_KINDS = new Set(['reserve', 'goal']);

export function normalizeSavingsGoal(rawRecord) {
  const rawTarget = rawRecord.targetAmount ?? rawRecord.target_amount ?? 0;
  const rawCurrent = rawRecord.currentAmount ?? rawRecord.current_amount ?? 0;
  const rawContribution =
    rawRecord.monthlyContribution ?? rawRecord.monthly_contribution ?? 0;
  const rawTargetDate = rawRecord.targetDate ?? rawRecord.target_date ?? null;

  return {
    id: rawRecord.id || generateClientUuid(),
    name: String(rawRecord.name || '').trim().slice(0, 120),
    kind: resolveGoalKind(rawRecord.kind),
    targetAmount: sanitizePositiveAmount(rawTarget),
    currentAmount: sanitizeNonNegativeAmount(rawCurrent),
    monthlyContribution: sanitizeNonNegativeAmount(rawContribution),
    targetDate: resolveOptionalDate(rawTargetDate),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
  };
}

/**
 * Computes progress, ETA in months, and surplus coverage for a single savings goal.
 */
export function calculateGoalProjection(goal, projectedSurplus = 0) {
  const remainingAmount = roundMoney(
    Math.max(0, goal.targetAmount - goal.currentAmount)
  );
  const progressPercent = computeGoalProgressPercent(
    goal.currentAmount,
    goal.targetAmount
  );
  const isCompleted = goal.targetAmount > 0 && remainingAmount === 0;
  const monthsToGoal = computeMonthsToGoal(
    remainingAmount,
    goal.monthlyContribution
  );
  const canAffordContribution =
    goal.monthlyContribution <= 0 || projectedSurplus >= goal.monthlyContribution;

  return {
    ...goal,
    remainingAmount,
    progressPercent,
    isCompleted,
    monthsToGoal,
    canAffordContribution,
  };
}

/**
 * Summarizes all savings goals against the current month's Projected Surplus.
 */
export function calculateGoalsSummary(goals, projectedSurplus = 0) {
  let totalSaved = 0;
  let totalTarget = 0;
  let totalMonthlyPlanned = 0;
  let completedCount = 0;

  const items = goals.map((goal) => {
    const projection = calculateGoalProjection(goal, projectedSurplus);
    totalSaved += goal.currentAmount;
    totalTarget += goal.targetAmount;
    if (!projection.isCompleted) {
      totalMonthlyPlanned += goal.monthlyContribution;
    }
    if (projection.isCompleted) {
      completedCount += 1;
    }
    return projection;
  });

  const remainingSurplusAfterGoals = roundMoney(
    projectedSurplus - totalMonthlyPlanned
  );
  const overallProgressPercent = computeGoalProgressPercent(
    totalSaved,
    totalTarget
  );

  return {
    items,
    count: goals.length,
    completedCount,
    totalSaved: roundMoney(totalSaved),
    totalTarget: roundMoney(totalTarget),
    totalMonthlyPlanned: roundMoney(totalMonthlyPlanned),
    remainingSurplusAfterGoals,
    overallProgressPercent,
    canFundAllGoals: projectedSurplus >= totalMonthlyPlanned,
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function resolveGoalKind(rawKind) {
  if (VALID_GOAL_KINDS.has(rawKind)) return rawKind;
  return 'reserve';
}

function sanitizePositiveAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_GOAL_AMOUNT) return MAX_GOAL_AMOUNT;
  return roundMoney(parsed);
}

function sanitizeNonNegativeAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_GOAL_AMOUNT) return MAX_GOAL_AMOUNT;
  return roundMoney(parsed);
}

function resolveOptionalDate(candidateDate) {
  if (isValidIsoDate(candidateDate)) return candidateDate;
  return null;
}

function computeGoalProgressPercent(currentAmount, targetAmount) {
  if (targetAmount <= 0) return 0;
  const raw = Math.round((currentAmount / targetAmount) * 100);
  return Math.min(100, Math.max(0, raw));
}

function computeMonthsToGoal(remainingAmount, monthlyContribution) {
  if (remainingAmount <= 0) return 0;
  if (monthlyContribution <= 0) return null;
  return Math.ceil(remainingAmount / monthlyContribution);
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}
