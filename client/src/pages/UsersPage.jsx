import React, { useState, useEffect } from 'react';
import { FiUserPlus, FiUsers, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../services/api';

const roleLabels = { admin: 'Админ', manager: 'Руководитель', employee: 'Сотрудник' };
const MAIN_ADMIN_USERNAME = 'admin';

const UsersPage = () => {
  const { user: authUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'manager',
    displayName: '',
  });
  const [editForm, setEditForm] = useState({ displayName: '', role: 'manager', password: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (authUser?.role === 'admin') {
      setLoading(true);
      fetchUsers();
    } else {
      setLoading(false);
    }
  }, [authUser?.role]);

  const fetchUsers = async () => {
    try {
      const res = await usersAPI.getAll();
      setUsers(res.data);
      setError('');
    } catch (e) {
      setError(e.response?.data?.message || 'Не удалось загрузить список пользователей');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await usersAPI.create(formData);
      fetchUsers();
      setShowModal(false);
      setFormData({ username: '', password: '', role: 'manager', displayName: '' });
    } catch (e) {
      setError(e.response?.data?.message || 'Ошибка при создании пользователя');
    }
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setEditForm({ displayName: u.displayName || '', role: u.role || 'manager', password: '' });
    setError('');
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { displayName: editForm.displayName.trim(), role: editForm.role };
      if (editForm.password.trim()) payload.password = editForm.password;
      await usersAPI.update(editingUser._id, payload);
      fetchUsers();
      setEditingUser(null);
    } catch (e) {
      setError(e.response?.data?.message || 'Ошибка при сохранении');
    }
  };

  const handleDelete = async (u) => {
    if (u.username === MAIN_ADMIN_USERNAME) return;
    if (!window.confirm(`Удалить пользователя «${u.displayName || u.username}»?`)) return;
    setError('');
    try {
      await usersAPI.delete(u._id);
      fetchUsers();
    } catch (e) {
      setError(e.response?.data?.message || 'Ошибка при удалении');
    }
  };

  if (authUser?.role !== 'admin') {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600">Доступ только для администратора.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 dark:border-blue-400"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
            <FiUsers className="text-blue-600 dark:text-blue-400" />
            Пользователи
          </h1>
          <p className="text-business-slate dark:text-gray-400">Управление пользователями системы</p>
        </div>
        <button
          type="button"
          onClick={() => { setShowModal(true); setError(''); }}
          className="btn-primary flex items-center gap-2"
        >
          <FiUserPlus />
          Добавить пользователя
        </button>
      </div>

      {error && (
        <div className="card bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 dark:border-red-400">
          <p className="text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Логин</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Отображаемое имя</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Группа прав</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Действия</th>
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
            {users.map((u) => (
              <tr key={u._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900 dark:text-gray-100">{u.username}</td>
                <td className="px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300">{u.displayName || '—'}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="px-2 py-1 text-xs rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                    {roleLabels[u.role] || u.role}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 p-1"
                      title="Редактировать"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(u)}
                      disabled={u.username === MAIN_ADMIN_USERNAME}
                      className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 p-1 disabled:opacity-40 disabled:cursor-not-allowed"
                      title={u.username === MAIN_ADMIN_USERNAME ? 'Главного админа удалить нельзя' : 'Удалить'}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">Нет пользователей</div>
        )}
      </div>

      {editingUser && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <FiEdit2 /> Редактировать пользователя
            </h2>
            <p className="text-sm text-gray-500 mb-4">Логин: {editingUser.username}</p>
            {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
            <form onSubmit={handleEditSubmit}>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Отображаемое имя</label>
                <input
                  type="text"
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Напр. Директор, HR"
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Группа прав</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  disabled={editingUser.username === MAIN_ADMIN_USERNAME}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                >
                  <option value="admin">Админ</option>
                  <option value="manager">Руководитель</option>
                </select>
                {editingUser.username === MAIN_ADMIN_USERNAME && (
                  <p className="text-xs text-amber-600 mt-1">Роль главного администратора нельзя изменить</p>
                )}
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Новый пароль (оставьте пустым, чтобы не менять)</label>
                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Минимум 6 символов"
                  minLength={6}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setEditingUser(null); setError(''); }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Отмена
                </button>
                <button type="submit" className="btn-primary">
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <FiUserPlus /> Добавить пользователя
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Логин *</label>
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value.trim() })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Уникальный логин"
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Пароль *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Группа прав *</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="admin">Админ</option>
                  <option value="manager">Руководитель</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">Руководители имеют все права, кроме добавления пользователей</p>
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">Отображаемое имя</label>
                <input
                  type="text"
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Напр. Директор, HR"
                />
                <p className="text-xs text-gray-500 mt-1">Подставляется в поле «Оценщик» в разделе Выполнение KPI</p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setError(''); }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Отмена
                </button>
                <button type="submit" className="btn-primary">
                  Создать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
