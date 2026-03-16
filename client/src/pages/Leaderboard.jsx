import React, { useState, useEffect } from 'react';
import { FiTrendingUp, FiAward, FiUsers, FiFilter, FiDownload } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { employeesAPI, ratingsAPI } from '../services/api';

const Leaderboard = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [timeRange, setTimeRange] = useState('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [employeesRes, ratingsRes] = await Promise.all([
        employeesAPI.getAll(),
        ratingsAPI.getAll()
      ]);
      
      const employeesData = employeesRes.data;
      const ratingsData = ratingsRes.data;
      
      // Calculate department analytics
      const deptMap = {};
      employeesData.forEach(emp => {
        if (!deptMap[emp.department]) {
          deptMap[emp.department] = {
            name: emp.department,
            count: 0,
            totalRating: 0,
            avgRating: 0,
            employees: []
          };
        }
        deptMap[emp.department].count++;
        deptMap[emp.department].totalRating += emp.averageRating || 0;
        deptMap[emp.department].employees.push(emp);
      });
      
      const departmentsData = Object.values(deptMap).map(dept => ({
        ...dept,
        avgRating: dept.count > 0 ? dept.totalRating / dept.count : 0
      }));
      
      setEmployees(employeesData);
      setDepartments(departmentsData);
      
      // Calculate overall analytics
      const totalRatings = ratingsData.length;
      const avgRating = employeesData.reduce((sum, emp) => sum + (emp.averageRating || 0), 0) / employeesData.length;
      
      setAnalytics({
        totalRatings,
        avgRating: avgRating.toFixed(2),
        totalEmployees: employeesData.length,
        totalDepartments: departmentsData.length
      });
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching leaderboard data:', error);
      setLoading(false);
    }
  };

  const getFilteredEmployees = () => {
    let filtered = [...employees];
    
    if (filter !== 'all') {
      filtered = filtered.filter(emp => emp.department === filter);
    }
    
    return filtered.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
  };

  const getRankIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getRatingColor = (rating) => {
    if (rating >= 9) return 'text-green-600';
    if (rating >= 8) return 'text-blue-600';
    if (rating >= 7) return 'text-yellow-600';
    if (rating >= 6) return 'text-orange-600';
    return 'text-red-600';
  };

  // Экранирование ячейки CSV для корректного отображения кириллицы и спецсимволов (RFC 4180)
  const escapeCsvCell = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const exportData = () => {
    const headers = ['Rank', 'Name', 'Position', 'Department', 'KPI', 'Показателей KPI'];
    const rows = [
      headers.map(escapeCsvCell).join(','),
      ...getFilteredEmployees().map((emp, index) =>
        [
          index + 1,
          emp.name,
          emp.position ?? '',
          emp.department ?? '',
          emp.averageRating?.toFixed(2) || '0.00',
          emp.ratings?.length || 0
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
              <h3 className="text-2xl font-bold text-green-900">{analytics.avgRating}</h3>
              <p className="text-green-700">Выполнение KPI</p>
            </div>
            <FiAward className="text-3xl text-green-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-purple-50 to-purple-100 border-l-4 border-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-purple-900">{analytics.totalRatings}</h3>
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
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Все время</option>
              <option value="month">Последний месяц</option>
              <option value="quarter">Последний квартал</option>
              <option value="year">Последний год</option>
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
              <YAxis domain={[0, 10]} />
              <Tooltip />
              <Bar dataKey="avgRating" fill="#1e3a8a" />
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
                    Выполнение KPI
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Показателей KPI
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Тренд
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
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{employee.name}</div>
                        <div className="text-sm text-gray-500">{employee.position}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                        {employee.department}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className={`text-lg font-bold ${getRatingColor(employee.averageRating)}`}>
                          {employee.averageRating?.toFixed(2) || '0.00'}
                        </span>
                        <div className="ml-3 w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ width: `${(employee.averageRating || 0) * 10}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {employee.ratings?.length || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <FiTrendingUp className="text-green-500 mr-1" />
                        <span className="text-sm text-green-600">+0.5</span>
                      </div>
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
