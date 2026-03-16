import React, { useEffect, useMemo, useState } from 'react';
import { FiBarChart2, FiCalendar, FiTrendingUp, FiUsers } from 'react-icons/fi';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { kpiAPI } from '../services/api';
import { getPremiumPercent } from '../utils/premium';

const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

function labelFromYYYYMM(yyyymm) {
  if (/^\d{4}-\d{2}$/.test(yyyymm)) {
    const [y, m] = yyyymm.split('-').map(Number);
    return `${MONTHS_RU[m - 1]} ${y}`;
  }
  // YYYY-MM-DD..YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(yyyymm)) {
    const [a, b] = yyyymm.split('..');
    const [ya, ma, da] = a.split('-').map(Number);
    const [yb, mb, db] = b.split('-').map(Number);
    if (ya === yb && ma === mb) {
      return `${da}–${db} ${MONTHS_RU[ma - 1]} ${ya}`;
    }
    return `${da}.${String(ma).padStart(2, '0')}.${ya}–${db}.${String(mb).padStart(2, '0')}.${yb}`;
  }
  return yyyymm;
}

const Analytics = () => {
  const [periods, setPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPeriods = async () => {
      try {
        const res = await kpiAPI.getPeriods();
        const list = Array.isArray(res.data) ? res.data : [];
        setPeriods(list);
        if (list.length > 0 && !list.includes(selectedPeriod)) setSelectedPeriod(list[list.length - 1]);
      } catch (e) {
        console.error('Error fetching KPI periods:', e);
      }
    };
    loadPeriods();
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await kpiAPI.getLeaderboard(selectedPeriod);
        setEmployees(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        console.error('Error fetching KPI analytics:', e);
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    };
    if (selectedPeriod) load();
  }, [selectedPeriod]);

  const departments = useMemo(() => {
    const map = {};
    for (const emp of employees) {
      const deptName = emp.department || '(без отдела)';
      if (!map[deptName]) map[deptName] = { name: deptName, count: 0, totalKpi: 0 };
      map[deptName].count += 1;
      map[deptName].totalKpi += emp.kpiPercent || 0;
    }
    return Object.values(map)
      .map(d => ({ ...d, avgKpiPercent: d.count > 0 ? d.totalKpi / d.count : 0 }))
      .sort((a, b) => b.avgKpiPercent - a.avgKpiPercent);
  }, [employees]);

  const companySummary = useMemo(() => {
    const totalEmployees = employees.length;
    const totalMetrics = employees.reduce((sum, e) => sum + (e.metricsCount || 0), 0);
    const avgKpiPercent = totalEmployees > 0
      ? employees.reduce((sum, e) => sum + (e.kpiPercent || 0), 0) / totalEmployees
      : 0;
    return { totalEmployees, totalDepartments: departments.length, totalMetrics, avgKpiPercent };
  }, [employees, departments.length]);

  const performanceDistribution = useMemo(() => {
    const buckets = [
      { range: '90–100%', min: 90, max: 100, color: '#10b981', count: 0 },
      { range: '80–89%', min: 80, max: 89.999, color: '#3b82f6', count: 0 },
      { range: '70–79%', min: 70, max: 79.999, color: '#f59e0b', count: 0 },
      { range: '0–69%', min: 0, max: 69.999, color: '#ef4444', count: 0 },
    ];
    for (const emp of employees) {
      const v = emp.kpiPercent || 0;
      const b = buckets.find(x => v >= x.min && v <= x.max);
      if (b) b.count += 1;
    }
    return buckets;
  }, [employees]);

  const trendPeriods = useMemo(() => periods.slice(0, 6).reverse(), [periods]);
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    const loadTrends = async () => {
      try {
        if (trendPeriods.length === 0) {
          setTrends([]);
          return;
        }
        const results = await Promise.all(
          trendPeriods.map(async (p) => {
            const res = await kpiAPI.getLeaderboard(p);
            const list = Array.isArray(res.data) ? res.data : [];
            const avg = list.length > 0 ? list.reduce((sum, e) => sum + (e.kpiPercent || 0), 0) / list.length : 0;
            return { period: p, month: labelFromYYYYMM(p), avgKpiPercent: avg };
          })
        );
        setTrends(results);
      } catch (e) {
        console.error('Error fetching KPI trends:', e);
        setTrends([]);
      }
    };
    loadTrends();
  }, [trendPeriods.join('|')]);

  const COLORS = ['#1e3a8a', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
            <FiBarChart2 className="text-blue-600 dark:text-blue-400" />
            Аналитика
          </h1>
          <p className="text-business-slate">KPI за выбранный месяц (без “среднего за всё время”)</p>
        </div>
        <div className="w-full sm:w-auto">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
          >
            {periods.length === 0 ? (
              <option value={selectedPeriod}>{selectedPeriod}</option>
            ) : (
              periods.map(p => <option key={p} value={p}>{p}</option>)
            )}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div className="card bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/20 border-l-4 border-blue-500 dark:border-blue-400">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-blue-900 dark:text-blue-100">{companySummary.totalEmployees}</h3>
              <p className="text-blue-700 dark:text-blue-300">Сотрудников</p>
            </div>
            <FiUsers className="text-3xl text-blue-500 dark:text-blue-400" />
          </div>
        </div>

        <div className="card bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/20 border-l-4 border-green-500 dark:border-green-400">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-green-900 dark:text-green-100">{companySummary.avgKpiPercent.toFixed(1)}%</h3>
              <p className="text-green-700 dark:text-green-300">KPI за месяц</p>
            </div>
            <FiTrendingUp className="text-3xl text-green-500 dark:text-green-400" />
          </div>
        </div>

        <div className="card bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/20 border-l-4 border-purple-500 dark:border-purple-400">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-purple-900 dark:text-purple-100">{companySummary.totalMetrics}</h3>
              <p className="text-purple-700 dark:text-purple-300">Показателей KPI</p>
            </div>
            <FiTrendingUp className="text-3xl text-purple-500 dark:text-purple-400" />
          </div>
        </div>

        <div className="card bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/30 dark:to-amber-800/20 border-l-4 border-amber-500 dark:border-amber-400">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-amber-900 dark:text-amber-100">{companySummary.totalDepartments}</h3>
              <p className="text-amber-700 dark:text-amber-300">Отделов</p>
            </div>
            <FiCalendar className="text-3xl text-amber-500 dark:text-amber-400" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6">
        <div className="card">
          <h3 className="text-lg sm:text-xl font-bold mb-4 text-business-navy dark:text-blue-200">Динамика KPI (по месяцам)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis domain={[0, 100]} />
              <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, 'KPI']} />
              <Legend />
              <Line type="monotone" dataKey="avgKpiPercent" stroke="#3b82f6" name="Средний KPI за месяц" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200">Распределение KPI</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={performanceDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={false}
                outerRadius={90}
                dataKey="count"
              >
                {performanceDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(v, _, p) => [v, p?.payload?.range || '']} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200">KPI по отделам</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={departments}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
              <YAxis domain={[0, 100]} />
              <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, 'KPI']} />
              <Bar dataKey="avgKpiPercent" fill="#1e3a8a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200">Сотрудники по отделам</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={departments}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, count }) => `${name}: ${count}`}
                outerRadius={90}
                fill="#8884d8"
                dataKey="count"
              >
                {departments.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="text-xl font-bold mb-6 text-business-navy dark:text-blue-200">Детальная информация по отделам</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[400px]">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Отдел</th>
                <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Сотрудники</th>
                <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">KPI за период</th>
                <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Премия, %</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {departments.map((dept) => (
                <tr key={dept.name} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <td className="px-3 sm:px-6 py-3 sm:py-4">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                      {dept.name}
                    </span>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm text-gray-900">{dept.count}</td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4">
                    <div className="flex items-center">
                      <span className="text-sm font-medium text-gray-900 mr-2">{dept.avgKpiPercent.toFixed(1)}%</span>
                      <div className="w-16 sm:w-24 bg-gray-200 rounded-full h-2 shrink-0">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${Math.max(0, Math.min(100, dept.avgKpiPercent || 0))}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4">
                    <span className="text-sm font-semibold text-green-700 dark:text-green-400">
                      {getPremiumPercent(dept.avgKpiPercent)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
