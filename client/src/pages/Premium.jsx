import React, { useEffect, useState } from 'react';
import { FiDollarSign, FiInfo, FiAward, FiCalendar } from 'react-icons/fi';
import { DEFAULT_PREMIUM_RULES, getPremiumPercent } from '../utils/premium';
import { kpiAPI } from '../services/api';

const Premium = () => {
  const examples = [98, 87, 72, 55, 42];
  const [periods, setPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await kpiAPI.getPeriods();
        const list = Array.isArray(res.data) ? res.data : [];
        setPeriods(list);
        const last = list[list.length - 1];
        const initial = last || '';
        setSelectedPeriod(initial);
        if (initial) {
          const lb = await kpiAPI.getLeaderboard(initial);
          setEmployees(Array.isArray(lb.data) ? lb.data : []);
        } else {
          setEmployees([]);
        }
      } catch (e) {
        console.error('Error loading premium data:', e);
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const loadEmployees = async () => {
      try {
        setLoading(true);
        const lb = await kpiAPI.getLeaderboard(selectedPeriod);
        setEmployees(Array.isArray(lb.data) ? lb.data : []);
      } catch (e) {
        console.error('Error loading employees premiums:', e);
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    };
    if (selectedPeriod) {
      loadEmployees();
    }
  }, [selectedPeriod]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
          <FiDollarSign className="text-green-600 dark:text-green-400" />
          Премирование по KPI
        </h1>
        <p className="text-business-slate dark:text-gray-400 mt-1 text-sm sm:text-base">
          Правила начисления премии в зависимости от выполнения KPI за период. Используются в разделе Рейтинг и Аналитика.
        </p>
      </div>

      <div className="card bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500 dark:border-amber-400">
        <div className="flex items-start gap-3">
          <FiInfo className="text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" size={20} />
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-200">Как считается премия</p>
            <p className="text-amber-800 dark:text-amber-200/90 text-sm mt-1">
              По итогам периода сотруднику начисляется доля от максимальной премии (базовый фонд × коэффициент по таблице).
              KPI считается в разделе «Выполнение KPI» по нормам критериев отдела. Чем выше KPI за выбранный период — тем выше % премии.
            </p>
          </div>
        </div>
      </div>

      {/* Выбор периода и список сотрудников с премией */}
      <div className="card">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
              <FiCalendar />
              Премия по сотрудникам за период
            </h2>
            <p className="text-business-slate dark:text-gray-400 text-sm">
              Здесь видно, какой сотрудник и за какой KPI получает сколько процентов премии.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-700 dark:text-gray-300">Период:</span>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
            >
              {periods.length === 0 ? (
                <option value="">Нет периодов</option>
              ) : (
                periods.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-8">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            Нет данных о KPI за выбранный период
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px]">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase">Сотрудник</th>
                  <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase">Отдел</th>
                  <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase">KPI за период</th>
                  <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase">Премия, %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-600 bg-white dark:bg-gray-800">
                {employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="px-4 py-3 text-sm">
                      <div className="font-medium text-gray-900 dark:text-gray-100">{emp.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{emp.position}</div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                        {emp.department || '(без отдела)'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100">
                      {(emp.kpiPercent ?? 0).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-green-700 dark:text-green-400">
                      {getPremiumPercent(emp.kpiPercent ?? 0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="text-xl font-bold text-business-navy dark:text-blue-200 mb-4 flex items-center gap-2">
          <FiAward />
          Таблица коэффициентов премии
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">KPI за период</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">% от премии</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-600 bg-white dark:bg-gray-800">
              {DEFAULT_PREMIUM_RULES.map((rule, idx) => (
                <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100">{rule.label}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-green-700 dark:text-green-400">{rule.bonusPercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 className="text-xl font-bold text-business-navy dark:text-blue-200 mb-4">Пример расчёта</h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
          При KPI за период, например 87%, сотрудник попадает в диапазон «85–89%» и получает 90% от премии.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full max-w-md">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">KPI, %</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Премия, %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-600 bg-white dark:bg-gray-800">
              {examples.map((kpi) => (
                <tr key={kpi} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-100">{kpi}%</td>
                  <td className="px-4 py-2 text-sm font-semibold text-green-700 dark:text-green-400">{getPremiumPercent(kpi)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Premium;
