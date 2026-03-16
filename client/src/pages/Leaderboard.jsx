import React, { useState, useEffect } from 'react';
import { FiTrendingUp, FiAward, FiUsers, FiFilter, FiDownload } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { kpiAPI } from '../services/api';

const Leaderboard = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [periods, setPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const periodsRes = await kpiAPI.getPeriods();
      const availablePeriods = Array.isArray(periodsRes.data) ? periodsRes.data : [];
      setPeriods(availablePeriods);
      
      // periods приходят в хронологическом порядке (старые → новые), берём последний как актуальный
      const defaultPeriod = availablePeriods.length > 0 ? availablePeriods[availablePeriods.length - 1] : selectedPeriod;
      const periodToLoad = availablePeriods.includes(selectedPeriod) ? selectedPeriod : defaultPeriod;
      setSelectedPeriod(periodToLoad);
      const leaderboardRes = await kpiAPI.getLeaderboard(periodToLoad);
      const employeesData = Array.isArray(leaderboardRes.data) ? leaderboardRes.data : [];
      
      // Calculate department analytics (KPI %)
      const deptMap = {};
      employeesData.forEach(emp => {
        const deptName = emp.department || '(без отдела)';
        if (!deptMap[deptName]) {
          deptMap[deptName] = { name: deptName, count: 0, totalKpi: 0, avgKpiPercent: 0 };
        }
        deptMap[deptName].count++;
        deptMap[deptName].totalKpi += emp.kpiPercent || 0;
      });
      const departmentsData = Object.values(deptMap).map(dept => ({
        ...dept,
        avgKpiPercent: dept.count > 0 ? dept.totalKpi / dept.count : 0
      }));
      
      setEmployees(employeesData);
      setDepartments(departmentsData);
      
      const totalMetrics = employeesData.reduce((sum, emp) => sum + (emp.metricsCount || 0), 0);
      const avgKpi = employeesData.length > 0
        ? employeesData.reduce((sum, emp) => sum + (emp.kpiPercent || 0), 0) / employeesData.length
        : 0;
      
      setAnalytics({
        totalMetrics,
        avgKpiPercent: avgKpi.toFixed(1),
        totalEmployees: employeesData.length,
        totalDepartments: departmentsData.length
      });
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching leaderboard data:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const leaderboardRes = await kpiAPI.getLeaderboard(selectedPeriod);
        const employeesData = Array.isArray(leaderboardRes.data) ? leaderboardRes.data : [];

        const deptMap = {};
        employeesData.forEach(emp => {
          const deptName = emp.department || '(без отдела)';
          if (!deptMap[deptName]) {
            deptMap[deptName] = { name: deptName, count: 0, totalKpi: 0, avgKpiPercent: 0 };
          }
          deptMap[deptName].count++;
          deptMap[deptName].totalKpi += emp.kpiPercent || 0;
        });
        const departmentsData = Object.values(deptMap).map(dept => ({
          ...dept,
          avgKpiPercent: dept.count > 0 ? dept.totalKpi / dept.count : 0
        }));

        setEmployees(employeesData);
        setDepartments(departmentsData);

        const totalMetrics = employeesData.reduce((sum, emp) => sum + (emp.metricsCount || 0), 0);
        const avgKpi = employeesData.length > 0
          ? employeesData.reduce((sum, emp) => sum + (emp.kpiPercent || 0), 0) / employeesData.length
          : 0;

        setAnalytics({
          totalMetrics,
          avgKpiPercent: avgKpi.toFixed(1),
          totalEmployees: employeesData.length,
          totalDepartments: departmentsData.length
        });
      } catch (e) {
        console.error('Error fetching leaderboard data:', e);
      } finally {
        setLoading(false);
      }
    };
    if (selectedPeriod) load();
  }, [selectedPeriod]);

  const getFilteredEmployees = () => {
    let filtered = [...employees];
    
    if (filter !== 'all') {
      filtered = filtered.filter(emp => (emp.department || '(без отдела)') === filter);
    }
    
    return filtered.sort((a, b) => (b.kpiPercent || 0) - (a.kpiPercent || 0));
  };

  const getRankIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getRatingColor = (rating) => {
    if (rating >= 90) return 'text-green-600';
    if (rating >= 80) return 'text-blue-600';
    if (rating >= 70) return 'text-yellow-600';
    if (rating >= 60) return 'text-orange-600';
    return 'text-red-600';
  };

  // Экранирование ячейки CSV для корректного отображения кириллицы и спецсимволов (RFC 4180)
  const escapeCsvCell = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const exportData = () => {
    const headers = ['Ранг', 'ФИО', 'Должность', 'Отдел', 'KPI, %', 'Показателей KPI', 'Период'];
    const rows = [
      headers.map(escapeCsvCell).join(','),
      ...getFilteredEmployees().map((emp, index) =>
        [
          index + 1,
          emp.name,
          emp.position ?? '',
          emp.department ?? '',
          (emp.kpiPercent ?? 0).toFixed(1),
          emp.metricsCount ?? 0,
          emp.period ?? selectedPeriod
        ].map(escapeCsvCell).join(',')
      )
    ];
    const csvText = rows.join('\r\n');
    const BOM = '\uFEFF'; // UTF-8 BOM для корректного открытия кириллицы в Excel
    const blob = new Blob([BOM + csvText], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leaderboard.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const filteredEmployees = getFilteredEmployees();
  const COLORS = ['#1e3a8a', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-business-navy flex items-center gap-2">
            <FiTrendingUp className="text-blue-600" />
            Рейтинг сотрудников
          </h1>
          <p className="text-business-slate">Сравнительная таблица производительности</p>
        </div>
        <button
          onClick={exportData}
          className="btn-primary flex items-center gap-2"
        >
          <FiDownload />
          Экспорт CSV
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card bg-gradient-to-br from-blue-50 to-blue-100 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-blue-900">{analytics.totalEmployees}</h3>
              <p className="text-blue-700">Всего сотрудников</p>
            </div>
            <FiUsers className="text-3xl text-blue-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-green-50 to-green-100 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-green-900">{analytics.avgKpiPercent}%</h3>
              <p className="text-green-700">KPI за период</p>
            </div>
            <FiAward className="text-3xl text-green-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-purple-50 to-purple-100 border-l-4 border-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-purple-900">{analytics.totalMetrics}</h3>
              <p className="text-purple-700">Показателей KPI</p>
            </div>
            <FiTrendingUp className="text-3xl text-purple-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-amber-50 to-amber-100 border-l-4 border-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-amber-900">{analytics.totalDepartments}</h3>
              <p className="text-amber-700">Отделов</p>
            </div>
            <FiFilter className="text-3xl text-amber-500" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Фильтр по отделу
            </label>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Все отделы</option>
              {departments.map(dept => (
                <option key={dept.name} value={dept.name}>{dept.name}</option>
              ))}
            </select>
          </div>
          
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Период
            </label>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {periods.length === 0 ? (
                <option value={selectedPeriod}>{selectedPeriod}</option>
              ) : (
                periods.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Performance */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Производительность отделов</h3>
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

        {/* Department Distribution */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Распределение по отделам</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={departments}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, count }) => `${name}: ${count}`}
                outerRadius={80}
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

      {/* Leaderboard Table */}
      <div className="card">
        <h3 className="text-xl font-bold mb-6 text-business-navy">Рейтинг сотрудников по KPI</h3>
        
        {filteredEmployees.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            Нет данных для отображения
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ранг
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Сотрудник
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Отдел
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    KPI за месяц
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Показателей KPI
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredEmployees.map((employee, index) => (
                  <tr key={employee._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className="text-lg font-bold text-gray-900">
                          {getRankIcon(index + 1)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{employee.name}</div>
                        <div className="text-sm text-gray-500 break-words">{employee.position}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                        {employee.department || '(без отдела)'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <span className={`text-lg font-bold ${getRatingColor(employee.kpiPercent || 0)}`}>
                          {(employee.kpiPercent ?? 0).toFixed(1)}%
                        </span>
                        <div className="ml-3 w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ width: `${Math.max(0, Math.min(100, employee.kpiPercent || 0))}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {employee.metricsCount ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;
