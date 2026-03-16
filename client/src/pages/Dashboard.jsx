import { useEffect, useState } from "react";
import { employeesAPI, criteriaAPI, ratingsAPI } from "../services/api";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const Dashboard = () => {
  const [stats, setStats] = useState({ 
    employees: 0, 
    criteria: 0, 
    totalRatings: 0,
    avgRating: 0 
  });
  const [topEmployees, setTopEmployees] = useState([]);
  const [departmentData, setDepartmentData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [empsRes, critRes, ratingsRes] = await Promise.all([
          employeesAPI.getAll(),
          criteriaAPI.getAll(),
          ratingsAPI.getAll(),
        ]);
        
        const employees = empsRes.data;
        const criteria = critRes.data;
        const ratings = ratingsRes.data;
        
        // Calculate stats
        const avgRating = employees.length > 0 
          ? employees.reduce((sum, emp) => sum + (emp.averageRating || 0), 0) / employees.length 
          : 0;
        
        // Get top performers
        const topPerf = employees
          .sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0))
          .slice(0, 5);
        
        // Group by departments
        const deptMap = {};
        employees.forEach(emp => {
          if (!deptMap[emp.department]) {
            deptMap[emp.department] = {
              name: emp.department,
              count: 0,
              avgRating: 0,
              totalRating: 0
            };
          }
          deptMap[emp.department].count++;
          deptMap[emp.department].totalRating += emp.averageRating || 0;
        });
        
        const deptData = Object.values(deptMap).map(dept => ({
          ...dept,
          avgRating: dept.count > 0 ? dept.totalRating / dept.count : 0
        }));
        
        setStats({
          employees: employees.length,
          criteria: criteria.length,
          totalRatings: ratings.length,
          avgRating: avgRating.toFixed(1)
        });
        
        setTopEmployees(topPerf);
        setDepartmentData(deptData);
      } catch (err) {
        console.error("Dashboard loading error:", err);
      }
      setLoading(false);
    };
    
    loadDashboardData();
  }, []);

  const COLORS = ['#1e3a8a', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="card text-center p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 dark:border-blue-400 mx-auto mb-4"></div>
          <p className="text-business-slate dark:text-gray-400">Загрузка дашборда...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-4 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-business-navy dark:text-blue-200 mb-1 sm:mb-2">Дашборд</h1>
        <p className="text-business-slate dark:text-gray-400 text-sm sm:text-base">Обзор системы рейтинга сотрудников</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
        <div className="card bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/20 border-l-4 border-blue-500 dark:border-blue-400">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-2xl sm:text-3xl font-bold text-blue-900 dark:text-blue-100">{stats.employees}</h3>
              <p className="text-blue-700 dark:text-blue-300 text-sm sm:text-base">Сотрудников</p>
            </div>
            <div className="text-3xl sm:text-4xl text-blue-500 dark:text-blue-400 shrink-0">👥</div>
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/30 dark:to-amber-800/20 border-l-4 border-amber-500 dark:border-amber-400">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-2xl sm:text-3xl font-bold text-amber-900 dark:text-amber-100">{stats.criteria}</h3>
              <p className="text-amber-700 dark:text-amber-300 text-sm sm:text-base">Критериев оценки</p>
            </div>
            <div className="text-3xl sm:text-4xl text-amber-500 dark:text-amber-400 shrink-0">📋</div>
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/20 border-l-4 border-green-500 dark:border-green-400">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-2xl sm:text-3xl font-bold text-green-900 dark:text-green-100">{stats.totalRatings}</h3>
              <p className="text-green-700 dark:text-green-300 text-sm sm:text-base">Оценок всего</p>
            </div>
            <div className="text-3xl sm:text-4xl text-green-500 dark:text-green-400 shrink-0">⭐</div>
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/20 border-l-4 border-purple-500 dark:border-purple-400">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-2xl sm:text-3xl font-bold text-purple-900 dark:text-purple-100">{stats.avgRating}</h3>
              <p className="text-purple-700 dark:text-purple-300 text-sm sm:text-base">Выполнение KPI</p>
            </div>
            <div className="text-3xl sm:text-4xl text-purple-500 dark:text-purple-400 shrink-0">📊</div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6 mb-6 sm:mb-8">
        {/* Department Chart */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200">Распределение по отделам</h3>
          {departmentData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={departmentData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, count }) => `${name}: ${count}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {departmentData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-business-slate dark:text-gray-400">
              Нет данных для отображения
            </div>
          )}
        </div>

        {/* Top Performers */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Топ performers</h3>
          {topEmployees.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topEmployees}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                <YAxis domain={[0, 10]} />
                <Tooltip />
                <Bar dataKey="averageRating" fill="#1e3a8a" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-business-slate">
              Нет данных для отображения
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <h3 className="text-lg sm:text-xl font-bold mb-4 sm:mb-6 text-business-navy">Быстрые действия</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Link to="/employees" className="btn-primary text-center py-3 hover:bg-blue-700 transition-colors">
            👥 Управление сотрудниками
          </Link>
          <Link to="/criteria" className="btn-primary text-center py-3 hover:bg-blue-700 transition-colors">
            📋 Критерии
          </Link>
          <Link to="/kpi" className="btn-primary text-center py-3 hover:bg-blue-700 transition-colors">
            ⭐ Выполнение KPI
          </Link>
          <Link to="/analytics" className="btn-primary text-center py-3 hover:bg-blue-700 transition-colors">
            📊 Аналитика
          </Link>
        </div>
      </div>

      {/* Recent Activity */}
      {topEmployees.length > 0 && (
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200">Лучшие сотрудники</h3>
          <div className="space-y-3">
            {topEmployees.slice(0, 3).map((employee, index) => (
              <div key={employee._id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-500 dark:bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                    {index + 1}
                  </div>
                  <div>
                    <p className="font-semibold text-business-navy dark:text-blue-200">{employee.name}</p>
                    <p className="text-sm text-business-slate dark:text-gray-400">{employee.position}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{employee.averageRating?.toFixed(1) || '0.0'}</p>
                  <p className="text-xs text-business-slate dark:text-gray-400">KPI</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
