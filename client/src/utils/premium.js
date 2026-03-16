/**
 * Правила премирования по KPI: при KPI не ниже порога сотрудник получает соответствующий % от премии.
 * Пороги заданы по убыванию (сначала самый высокий).
 */
export const DEFAULT_PREMIUM_RULES = [
  { minKpi: 95, bonusPercent: 100, label: '95% и выше' },
  { minKpi: 90, bonusPercent: 100, label: '90–94%' },
  { minKpi: 85, bonusPercent: 90, label: '85–89%' },
  { minKpi: 80, bonusPercent: 80, label: '80–84%' },
  { minKpi: 70, bonusPercent: 60, label: '70–79%' },
  { minKpi: 60, bonusPercent: 40, label: '60–69%' },
  { minKpi: 50, bonusPercent: 20, label: '50–59%' },
  { minKpi: 0, bonusPercent: 0, label: 'ниже 50%' },
];

/**
 * Возвращает % премии за период по фактическому KPI (0–100).
 * @param {number} kpiPercent - KPI за период, 0..100
 * @param {Array<{minKpi: number, bonusPercent: number}>} rules - правила (по умолчанию DEFAULT_PREMIUM_RULES)
 * @returns {number}
 */
export function getPremiumPercent(kpiPercent, rules = DEFAULT_PREMIUM_RULES) {
  const kpi = Number(kpiPercent);
  if (isNaN(kpi) || kpi < 0) return 0;
  const sorted = [...rules].sort((a, b) => (b.minKpi ?? 0) - (a.minKpi ?? 0));
  for (const r of sorted) {
    if (kpi >= (r.minKpi ?? 0)) return r.bonusPercent ?? 0;
  }
  return 0;
}
