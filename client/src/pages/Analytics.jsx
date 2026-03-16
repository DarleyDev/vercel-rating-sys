import React, { useState, useEffect } from 'react';
import { FiBarChart2, FiTrendingUp, FiUsers, FiAward, FiCalendar, FiFilter } from 'react-icons/fi';
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  AreaChart, Area
} from 'recharts';
import { employeesAPI, ratingsAPI, criteriaAPI } from '../services/api';

const Analytics = () => {
  const [analytics, setAnalytics] = useState({
    departments: [],
    trends: [],
    criteriaAnalysis: [],
    performanceDistribution: [],
    topPerformers: [],
    companySummary: {}
  });
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('monthly');

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const fetchAnalytics = async () => {
    try {
      const [employeesRes, ratingsRes, criteriaRes] = await Promise.all([
        employeesAPI.getAll(),
        ratingsAPI.getAll(),
        criteriaAPI.getAll()
      ]);

      const employees = employeesRes.data;
      const ratings = ratingsRes.data;
      const criteria = criteriaRes.data;

      // Department analytics
      const deptMap = {};
      employees.forEach(emp => {
        if (!deptMap[emp.department]) {
          deptMap[emp.department] = {
            name: emp.department,
            count: 0,
            totalRating: 0,
            avgRating: 0,
            topPerformer: null,
            ratingDistribution: { excellent: 0, good: 0, average: 0, poor: 0 }
          };
        }
        deptMap[emp.department].count++;
        deptMap[emp.department].totalRating += emp.averageRating || 0;
        
        // Rating distribution
        const rating = emp.averageRating || 0;
        if (rating >= 9) deptMap[emp.department].ratingDistribution.excellent++;
        else if (rating >= 7) deptMap[emp.department].ratingDistribution.good++;
        else if (rating >= 5) deptMap[emp.department].ratingDistribution.average++;
        else deptMap[emp.department].ratingDistribution.poor++;
        
        // Track top performer
        if (!deptMap[emp.department].topPerformer || 
            (emp.averageRating || 0) > (deptMap[emp.department].topPerformer.averageRating || 0)) {
          deptMap[emp.department].topPerformer = emp;
        }
      });

      const departments = Object.values(deptMap).map(dept => ({
        ...dept,
        avgRating: dept.count > 0 ? dept.totalRating / dept.count : 0
      }));

      // Generate trends data (mock data for demonstration)
      const trends = generateTrendsData(ratings, timeRange);

      // Criteria analysis
      const criteriaAnalysis = criteria.map(criterion => {
        const criterionRatings = ratings.filter(r => r.criteria._id === criterion._id);
        const avgScore = criterionRatings.length > 0 
          ? criterionRatings.reduce((sum, r) => sum + r.score, 0) / criterionRatings.length 
          : 0;
        
        return {
          name: criterion.name,
          avgScore: avgScore.toFixed(2),
          weight: criterion.weight,
          totalRatings: criterionRatings.length
        };
      });

      // Performance distribution
      const performanceDistribution = [
        { range: '9-10', count: employees.filter(emp => (emp.averageRating || 0) >= 9).length, color: '#10b981' },
        { range: '7-8', count: employees.filter(emp => (emp.averageRating || 0) >= 7 && (emp.averageRating || 0) < 9).length, color: '#3b82f6' },
        { range: '5-6', count: employees.filter(emp => (emp.averageRating || 0) >= 5 && (emp.averageRating || 0) < 7).length, color: '#f59e0b' },
        { range: '1-4', count: employees.filter(emp => (emp.averageRating || 0) < 5).length, color: '#ef4444' }
      ];

      // Top performers
      const topPerformers = employees
        .sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0))
        .slice(0, 10);

      // Company summary
      const companySummary = {
        totalEmployees: employees.length,
        avgRating: employees.reduce((sum, emp) => sum + (emp.averageRating || 0), 0) / employees.length,
        totalRatings: ratings.length,
        totalDepartments: departments.length,
        topPerformersCount: employees.filter(emp => (emp.averageRating || 0) >= 8).length
      };

      setAnalytics({
        departments,
        trends,
        criteriaAnalysis,
        performanceDistribution,
        topPerformers,
        companySummary
      });

      setLoading(false);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setLoading(false);
    }
  };

  const generateTrendsData = (ratings, range) => {
    // Mock trends data - in real app this would come from API
    const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'];
    return months.map(month => ({
      month,
      avgRating: 7.5 + Math.random() * 1.5,
      totalRatings: Math.floor(Math.random() * 50) + 20,
      participationRate: 75 + Math.random() * 20
    }));
  };

  const COLORS = ['#1e3a8a', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-business-navy flex items-center gap-2">
            <FiBarChart2 className="text-blue-600" />
            Аналитика
          </h1>
          <p className="text-business-slate">Детальная аналитика и отчеты</p>
        </div>
        <div className="flex items-center gap-4">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="monthly">Помесячно</option>
            <option value="quarterly">Поквартально</option>
            <option value="yearly">Годовая</option>
          </select>
        </div>
      </div>

      {/* Company Summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="card bg-gradient-to-br from-blue-50 to-blue-100 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-blue-900">{analytics.companySummary.totalEmployees}</h3>
              <p className="text-blue-700">Сотрудников</p>
            </div>
            <FiUsers className="text-3xl text-blue-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-green-50 to-green-100 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-green-900">{analytics.companySummary.avgRating?.toFixed(2)}</h3>
              <p className="text-green-700">Средний KPI</p>
            </div>
            <FiAward className="text-3xl text-green-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-purple-50 to-purple-100 border-l-4 border-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-purple-900">{analytics.companySummary.totalRatings}</h3>
              <p className="text-purple-700">Показателей KPI</p>
            </div>
            <FiTrendingUp className="text-3xl text-purple-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-amber-50 to-amber-100 border-l-4 border-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-amber-900">{analytics.companySummary.totalDepartments}</h3>
              <p className="text-amber-700">Отделов</p>
            </div>
            <FiCalendar className="text-3xl text-amber-500" />
          </div>
        </div>
        
        <div className="card bg-gradient-to-br from-rose-50 to-rose-100 border-l-4 border-rose-500">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-rose-900">{analytics.companySummary.topPerformersCount}</h3>
              <p className="text-rose-700">Лучших по KPI</p>
            </div>
            <FiAward className="text-3xl text-rose-500" />
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance Trends */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Динамика производительности</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={analytics.trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis domain={[0, 10]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="avgRating" stroke="#3b82f6" name="Средний KPI" />
              <Line type="monotone" dataKey="participationRate" stroke="#10b981" name="Участие %" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Performance Distribution */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Распределение производительности</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={analytics.performanceDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ range, count }) => `${range}: ${count}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="count"
              >
                {analytics.performanceDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Comparison */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Сравнение отделов</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={analytics.departments}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
              <YAxis domain={[0, 10]} />
              <Tooltip />
              <Bar dataKey="avgRating" fill="#1e3a8a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Criteria Analysis */}
        <div className="card">
          <h3 className="text-xl font-bold mb-4 text-business-navy">Анализ критериев</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={analytics.criteriaAnalysis}>
              <PolarGrid />
              <PolarAngleAxis dataKey="name" />
              <PolarRadiusAxis angle={90} domain={[0, 10]} />
              <Radar name="Средний показатель" dataKey="avgScore" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Department Details */}
      <div className="card">
        <h3 className="text-xl font-bold mb-6 text-business-navy">Детальная информация по отделам</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Отдел
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Сотрудники
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Средний KPI
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Лучший сотрудник
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Распределение по KPI
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {analytics.departments.map((dept) => (
                <tr key={dept.name} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                      {dept.name}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {dept.count}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <span className="text-sm font-medium text-gray-900 mr-2">
                        {dept.avgRating.toFixed(2)}
                      </span>
                      <div className="w-16 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${dept.avgRating * 10}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {dept.topPerformer?.name || 'Н/Д'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex gap-1">
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                        {dept.ratingDistribution.excellent}
                      </span>
                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                        {dept.ratingDistribution.good}
                      </span>
                      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                        {dept.ratingDistribution.average}
                      </span>
                      <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">
                        {dept.ratingDistribution.poor}
                      </span>
                    </div>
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
