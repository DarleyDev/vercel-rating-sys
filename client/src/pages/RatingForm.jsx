import React, { useState, useEffect } from 'react';
import { FiStar, FiSave, FiUser, FiCalendar } from 'react-icons/fi';
import { employeesAPI, criteriaAPI, ratingsAPI } from '../services/api';

const RatingForm = () => {
  const [employees, setEmployees] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [ratings, setRatings] = useState({});
  const [reviewer, setReviewer] = useState('');
  const [period, setPeriod] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [empsRes, critRes] = await Promise.all([
        employeesAPI.getAll(),
        criteriaAPI.getAll()
      ]);
      
      setEmployees(empsRes.data);
      setCriteria(critRes.data);
      
      // Initialize ratings with default values
      const initialRatings = {};
      critRes.data.forEach(criterion => {
        initialRatings[criterion._id] = 5; // Default rating
      });
      setRatings(initialRatings);
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const handleRatingChange = (criteriaId, score) => {
    setRatings(prev => ({
      ...prev,
      [criteriaId]: score
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!selectedEmployee) {
      alert('Пожалуйста, выберите сотрудника');
      return;
    }
    
    if (!reviewer.trim()) {
      alert('Пожалуйста, укажите имя оценщика');
      return;
    }
    
    setSubmitting(true);
    
    try {
      // Create rating for each criterion
      const ratingPromises = Object.entries(ratings).map(([criteriaId, score]) => 
        ratingsAPI.create({
          employee: selectedEmployee,
          criteria: criteriaId,
          score: score,
          reviewer: reviewer,
          period: period
        })
      );
      
      await Promise.all(ratingPromises);
      
      // Update employee average rating
      const employeeRatings = await ratingsAPI.getAll();
      const empRatings = employeeRatings.data.filter(r => r.employee._id === selectedEmployee);
      const avgRating = empRatings.reduce((sum, r) => sum + r.score, 0) / empRatings.length;
      
      await employeesAPI.update(selectedEmployee, { averageRating: avgRating });
      
      setSuccess(true);
      
      // Reset form
      setSelectedEmployee('');
      setReviewer('');
      const resetRatings = {};
      criteria.forEach(criterion => {
        resetRatings[criterion._id] = 5;
      });
      setRatings(resetRatings);
      
      setTimeout(() => setSuccess(false), 3000);
      
    } catch (error) {
      console.error('Error submitting ratings:', error);
      const msg = error.response?.data?.message || error.message || 'Ошибка при сохранении оценок';
      alert(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 9) return 'text-green-600';
    if (score >= 7) return 'text-blue-600';
    if (score >= 5) return 'text-yellow-600';
    return 'text-red-600';
  };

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
      <div>
        <h1 className="text-3xl font-bold text-business-navy flex items-center gap-2">
          <FiStar className="text-blue-600" />
          Оценка сотрудников
        </h1>
        <p className="text-business-slate">Оцените сотрудников по установленным критериям</p>
      </div>

      {success && (
        <div className="card bg-green-50 border-l-4 border-green-500">
          <p className="text-green-800 font-semibold">
            ✅ Оценки успешно сохранены!
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Employee Selection */}
        <div className="card">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-700 text-sm font-bold mb-2">
                <FiUser className="inline mr-1" />
                Сотрудник
              </label>
              <select
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Выберите сотрудника</option>
                {employees.map(emp => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} - {emp.position}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-gray-700 text-sm font-bold mb-2">
                Оценщик
              </label>
              <input
                type="text"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                required
                placeholder="Ваше имя"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-gray-700 text-sm font-bold mb-2">
                <FiCalendar className="inline mr-1" />
                Период оценки
              </label>
              <input
                type="date"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Rating Criteria */}
        {selectedEmployee && (
          <div className="card">
            <h3 className="text-xl font-bold mb-6 text-business-navy">
              Критерии оценки
            </h3>
            
            <div className="space-y-6">
              {criteria.map((criterion) => (
                <div key={criterion._id} className="border-b border-gray-200 pb-6 last:border-b-0">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h4 className="text-lg font-semibold text-business-navy">
                        {criterion.name}
                      </h4>
                      {criterion.description && (
                        <p className="text-business-slate text-sm mt-1">
                          {criterion.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-sm text-gray-500">Вес:</span>
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-blue-600 h-2 rounded-full" 
                              style={{ width: `${criterion.weight * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-semibold text-gray-700">
                            {criterion.weight}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Star Rating */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600 mr-2">Оценка:</span>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => handleRatingChange(criterion._id, score)}
                        className={`text-2xl transition-colors ${
                          score <= ratings[criterion._id] 
                            ? 'text-yellow-400 hover:text-yellow-500' 
                            : 'text-gray-300 hover:text-gray-400'
                        }`}
                      >
                        <FiStar className={score <= ratings[criterion._id] ? 'fill-current' : ''} />
                      </button>
                    ))}
                    <span className={`ml-4 font-bold text-lg ${getScoreColor(ratings[criterion._id])}`}>
                      {ratings[criterion._id]}/10
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submit Button */}
        {selectedEmployee && (
          <div className="flex justify-center">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex items-center gap-2 text-lg px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiSave />
              {submitting ? 'Сохранение...' : 'Сохранить оценки'}
            </button>
          </div>
        )}
      </form>

      {!selectedEmployee && (
        <div className="card text-center py-12">
          <FiUser className="text-gray-400 text-5xl mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Выберите сотрудника для оценки
          </h3>
          <p className="text-gray-500">
            Начните с выбора сотрудника из списка выше
          </p>
        </div>
      )}
    </div>
  );
};

export default RatingForm;
