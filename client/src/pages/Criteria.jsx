import React, { useState, useEffect } from 'react';
import { FiList, FiEdit2, FiTrash2, FiPlus, FiInfo } from 'react-icons/fi';
import { criteriaAPI, employeesAPI } from '../services/api';

const Criteria = () => {
  const [criteria, setCriteria] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    weight: 0.1,
    description: '',
    department: '',
    norm: '',
    normUnit: '',
    normDirection: 'more'
  });
  const [filterDepartment, setFilterDepartment] = useState('');
  const [isCustomDepartment, setIsCustomDepartment] = useState(false);

  useEffect(() => {
    fetchCriteria();
  }, []);

  const fetchCriteria = async () => {
    try {
      const [criteriaRes, employeesRes] = await Promise.all([
        criteriaAPI.getAll(),
        employeesAPI.getAll()
      ]);
      const crit = Array.isArray(criteriaRes?.data) ? criteriaRes.data : [];
      const emps = Array.isArray(employeesRes?.data) ? employeesRes.data : [];
      setCriteria(crit);
      const deptList = [...new Set([
        ...crit.map(c => (c.department || '').trim()).filter(Boolean),
        ...emps.map(e => (e.department || '').trim()).filter(Boolean)
      ])].sort((a, b) => a.localeCompare(b, 'ru'));
      setDepartments(deptList);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching criteria:', error);
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingCriterion) {
        await criteriaAPI.update(editingCriterion._id, formData);
      } else {
        await criteriaAPI.create(formData);
      }
      
      fetchCriteria();
      setShowModal(false);
      setEditingCriterion(null);
      setFormData({ name: '', weight: 0.1, description: '', department: '', norm: '', normUnit: '', normDirection: 'more' });
    } catch (error) {
      console.error('Error saving criterion:', error);
      alert('Ошибка при сохранении критерия');
    }
  };

  const handleEdit = (criterion) => {
    setEditingCriterion(criterion);
    setFormData({
      name: criterion.name,
      weight: criterion.weight,
      description: criterion.description || '',
      department: criterion.department || '',
      norm: criterion.norm ?? '',
      normUnit: criterion.normUnit || '',
      normDirection: criterion.normDirection || 'more'
    });
    setIsCustomDepartment(Boolean(criterion.department) && !departments.includes(String(criterion.department).trim()));
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Вы уверены, что хотите удалить этот критерий? Все связанные оценки будут удалены.')) {
      try {
        await criteriaAPI.delete(id);
        fetchCriteria();
      } catch (error) {
        console.error('Error deleting criterion:', error);
        alert('Ошибка при удалении критерия');
      }
    }
  };

  const validateWeight = (value) => {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 1) {
      return 'Вес должен быть числом от 0 до 1';
    }
    return '';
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
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
            <FiList className="text-blue-600 dark:text-blue-400" />
            Критерии
          </h1>
          <p className="text-business-slate dark:text-gray-400 text-sm sm:text-base">Критерии по отделам с нормами для расчёта KPI</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn-primary flex items-center justify-center gap-2 min-h-[44px] w-full sm:w-auto"
        >
          <FiPlus />
          Добавить критерий
        </button>
      </div>

      {/* Filter by department */}
      {criteria.length > 0 && (
        <div className="card">
          <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Отдел</label>
          <select
            value={filterDepartment}
            onChange={(e) => setFilterDepartment(e.target.value)}
            className="w-full max-w-xs px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
          >
            <option value="">Все отделы</option>
            {departments.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      )}

      {/* Total Weight Warning */}
      {criteria.length > 0 && (
        <div className="card bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500 dark:border-amber-400">
          <div className="flex items-center gap-2">
            <FiInfo className="text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-amber-800 dark:text-amber-200 font-semibold">
                Сумма весов по отделам должна быть около 1.0 для корректного расчёта KPI
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Criteria List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(filterDepartment ? criteria.filter(c => (c.department || '') === filterDepartment) : criteria).map((criterion) => (
          <div key={criterion._id} className="card hover:shadow-lg transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-semibold text-business-navy dark:text-blue-200">
                    {criterion.name}
                  </h3>
                  {criterion.department && (
                    <span className="px-2 py-0.5 text-xs rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">{criterion.department}</span>
                  )}
                </div>
                <p className="text-business-slate dark:text-gray-400 text-sm mb-3">
                  {criterion.description || 'Нет описания'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleEdit(criterion)}
                  className="text-blue-600 hover:text-blue-800"
                  type="button"
                >
                  <FiEdit2 />
                </button>
                <button
                  onClick={() => handleDelete(criterion._id)}
                  className="text-red-600 hover:text-red-800"
                  type="button"
                >
                  <FiTrash2 />
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500 dark:text-gray-400">Вес:</span>
                <div className="w-24 bg-gray-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${criterion.weight * 100}%` }}></div>
                </div>
                <span className="text-sm font-semibold">{criterion.weight}</span>
              </div>
              {criterion.norm != null && (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Норма: {criterion.norm} {criterion.normUnit || ''} ({criterion.normDirection === 'less' ? '↓ меньше - лучше' : '↑ больше - лучше'})
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {criteria.length === 0 && (
        <div className="card text-center py-12">
          <FiList className="text-gray-400 text-5xl mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Нет критериев</h3>
          <p className="text-gray-500 mb-4">Добавьте критерии по отделам с нормами для расчёта KPI</p>
          <button onClick={() => setShowModal(true)} className="btn-primary">Добавить критерий</button>
        </div>
      )}

      {/* Модальное окно добавления/редактирования */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/60 flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-gray-100">
              {editingCriterion ? 'Редактировать критерий' : 'Добавить критерий'}
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">
                  Название критерия
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>
              
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">
                  Вес (от 0 до 1)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  max="1"
                  step="0.01"
                  value={formData.weight}
                  onChange={(e) => setFormData({...formData, weight: parseFloat(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Пример: 0.25 (25%), 0.1 (10%), 0.5 (50%)
                </p>
              </div>
              
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Отдел (группа критериев)</label>
                <select
                  value={isCustomDepartment ? '__custom__' : (formData.department || '')}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '__custom__') {
                      setIsCustomDepartment(true);
                      setFormData({ ...formData, department: formData.department || '' });
                    } else {
                      setIsCustomDepartment(false);
                      setFormData({ ...formData, department: v });
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                >
                  <option value="">(без отдела)</option>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  <option value="__custom__">Другой отдел…</option>
                </select>
                {isCustomDepartment && (
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="mt-2 w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    placeholder="Введите название отдела"
                  />
                )}
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Норма (целевое значение)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={formData.norm}
                  onChange={(e) => setFormData({...formData, norm: e.target.value === '' ? '' : parseFloat(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="Число"
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Единица измерения</label>
                <input
                  type="text"
                  value={formData.normUnit}
                  onChange={(e) => setFormData({...formData, normUnit: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="Напр. %, ч, шт."
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Чем лучше</label>
                <select
                  value={formData.normDirection}
                  onChange={(e) => setFormData({...formData, normDirection: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                >
                  <option value="more">Больше — лучше</option>
                  <option value="less">Меньше — лучше</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Описание (необязательно)</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  rows="2"
                  placeholder="Опишите критерий..."
                />
              </div>
              
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingCriterion(null);
                    setFormData({ name: '', weight: 0.1, description: '', department: '', norm: '', normUnit: '', normDirection: 'more' });
                  }}
                  className="px-4 py-2 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                >
                  {editingCriterion ? 'Сохранить' : 'Добавить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Criteria;
