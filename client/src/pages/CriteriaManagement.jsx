import React, { useState, useEffect } from 'react';
import { FiSettings, FiEdit2, FiTrash2, FiPlus, FiCheck, FiX } from 'react-icons/fi';

const CriteriaManagement = () => {
  const [criteria, setCriteria] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    weight: 0.5,
    description: ''
  });

  useEffect(() => {
    fetchCriteria();
  }, []);

  const fetchCriteria = async () => {
    try {
      const response = await fetch('/api/criteria');
      const data = await response.json();
      setCriteria(data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching criteria:', error);
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Проверка, что сумма весов не превышает 1
    const currentTotalWeight = criteria
      .filter(c => !editingCriterion || c._id !== editingCriterion._id)
      .reduce((sum, c) => sum + c.weight, 0);
    
    if (currentTotalWeight + formData.weight > 1) {
      alert('Сумма весов всех критериев не должна превышать 1.0');
      return;
    }

    try {
      const url = editingCriterion 
        ? `/api/criteria/${editingCriterion._id}`
        : '/api/criteria';
      const method = editingCriterion ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      if (response.ok) {
        fetchCriteria();
        setShowModal(false);
        setEditingCriterion(null);
        setFormData({ name: '', weight: 0.5, description: '' });
      }
    } catch (error) {
      console.error('Error saving criterion:', error);
    }
  };

  const handleEdit = (criterion) => {
    setEditingCriterion(criterion);
    setFormData({
      name: criterion.name,
      weight: criterion.weight,
      description: criterion.description || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Вы уверены, что хотите удалить этот критерий?')) {
      try {
        await fetch(`/api/criteria/${id}`, {
          method: 'DELETE',
        });
        fetchCriteria();
      } catch (error) {
        console.error('Error deleting criterion:', error);
      }
    }
  };

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
          <FiSettings className="text-blue-600" />
          Управление критериями оценки
        </h1>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition-colors"
        >
          <FiPlus />
          Добавить критерий
        </button>
      </div>

      {/* Информация о сумме весов */}
      <div className={`rounded-lg p-4 mb-6 ${
        totalWeight === 1 
          ? 'bg-green-50 border border-green-200' 
          : totalWeight > 1 
          ? 'bg-red-50 border border-red-200'
          : 'bg-yellow-50 border border-yellow-200'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold mb-1">Общий вес критериев</h3>
            <p className="text-sm text-gray-600">
              Сумма весов всех критериев должна быть равна 1.0
            </p>
          </div>
          <div className="text-2xl font-bold">
            {totalWeight.toFixed(2)}
            {totalWeight === 1 ? (
              <FiCheck className="inline ml-2 text-green-600" />
            ) : totalWeight > 1 ? (
              <FiX className="inline ml-2 text-red-600" />
            ) : null}
          </div>
        </div>
      </div>

      {/* Список критериев */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {criteria.map((criterion) => (
          <div key={criterion._id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-lg font-semibold text-gray-800">{criterion.name}</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => handleEdit(criterion)}
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                >
                  <FiEdit2 size={18} />
                </button>
                <button
                  onClick={() => handleDelete(criterion._id)}
                  className="text-red-600 hover:text-red-800 transition-colors"
                >
                  <FiTrash2 size={18} />
                </button>
              </div>
            </div>
            
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-600">Вес:</span>
                <span className="font-semibold">{(criterion.weight * 100).toFixed(0)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${criterion.weight * 100}%` }}
                ></div>
              </div>
            </div>
            
            {criterion.description && (
              <p className="text-gray-600 text-sm">{criterion.description}</p>
            )}
          </div>
        ))}
      </div>

      {criteria.length === 0 && (
        <div className="text-center py-12 bg-white rounded-lg shadow-md">
          <FiSettings className="mx-auto text-gray-400 mb-4" size={48} />
          <p className="text-gray-500">Критерии еще не добавлены</p>
          <button
            onClick={() => setShowModal(true)}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Добавить первый критерий
          </button>
        </div>
      )}

      {/* Модальное окно добавления/редактирования */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">
              {editingCriterion ? 'Редактировать критерий' : 'Добавить критерий'}
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Название критерия
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Вес (от 0 до 1)
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  max="1"
                  step="0.01"
                  value={formData.weight}
                  onChange={(e) => setFormData({...formData, weight: parseFloat(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Текущая сумма весов: {totalWeight.toFixed(2)}
                </p>
              </div>
              
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Описание (необязательно)
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                />
              </div>
              
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingCriterion(null);
                    setFormData({ name: '', weight: 0.5, description: '' });
                  }}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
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

export default CriteriaManagement;
