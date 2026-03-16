import React, { useState, useEffect } from 'react';
import { FiTarget, FiSave, FiUser, FiCalendar, FiTrendingUp } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { employeesAPI, criteriaAPI, ratingsAPI } from '../services/api';

// Вычисление % выполнения нормы по критерию
function getFulfillment(actual, criterion) {
  if (criterion.norm == null || criterion.norm === 0) return null;
  const dir = criterion.normDirection === 'less' ? 'less' : 'more';
  if (dir === 'more') {
    return Math.min(100, (actual / criterion.norm) * 100);
  }
  return actual > 0 ? Math.min(100, (criterion.norm / actual) * 100) : 0;
}

// Парсинг ДД.ММ.ГГГГ → { year, month } или null
function parseDDMMYYYY(str) {
  if (!str || typeof str !== 'string') return null;
  const trimmed = str.trim();
  if (!/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(trimmed)) return null;
  const [d, m, y] = trimmed.split('.').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return null;
  return { year: y, month: m };
}

const KPIPage = () => {
  const { user: authUser } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [values, setValues] = useState({});
  const [reviewer, setReviewer] = useState('');
  const ddmmyyyy = (d) =>
    `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  const defaultRange = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start: ddmmyyyy(start), end: ddmmyyyy(end) };
  };
  const [periodStartDisplay, setPeriodStartDisplay] = useState(() => defaultRange().start);
  const [periodEndDisplay, setPeriodEndDisplay] = useState(() => defaultRange().end);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if ((authUser?.role === 'admin' || authUser?.role === 'manager') && (authUser?.displayName || authUser?.username)) {
      setReviewer(authUser.displayName || authUser.username);
    }
  }, [authUser?.role, authUser?.displayName, authUser?.username]);

  const fetchData = async () => {
    try {
      const [empsRes, critRes] = await Promise.all([
        employeesAPI.getAll(),
        criteriaAPI.getAll()
      ]);
      const emps = empsRes.data;
      const crit = critRes.data;
      setEmployees(emps);
      setCriteria(crit);
      const depts = [...new Set([...(emps.map(e => e.department).filter(Boolean)), ...(crit.map(c => c.department).filter(Boolean))])].sort();
      setDepartments(depts);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const employeesInDept = selectedDepartment
    ? employees.filter(e => (e.department || '') === selectedDepartment)
    : [];
  const criteriaInDept = selectedDepartment
    ? criteria.filter(c => (c.department || '') === selectedDepartment)
    : [];

  useEffect(() => {
    const list = selectedDepartment ? criteria.filter(c => (c.department || '') === selectedDepartment) : [];
    const initial = {};
    list.forEach(c => {
      if (c.norm != null) initial[c._id] = c.norm;
      else initial[c._id] = '';
    });
    setValues(initial);
  }, [selectedDepartment, criteria]);

  const toYYYYMMDD = (dStr) => {
    const parsed = parseDDMMYYYY(dStr);
    if (!parsed) return null;
    const [dd, mm, yy] = dStr.trim().split('.').map(Number);
    return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  };

  // Загрузка сохранённых KPI только при валидных датах периода
  useEffect(() => {
    const startIso = toYYYYMMDD(periodStartDisplay);
    const endIso = toYYYYMMDD(periodEndDisplay);
    if (!selectedEmployee || !startIso || !endIso) return;
    ratingsAPI.getByEmployeeAndRange(selectedEmployee, startIso, endIso)
      .then((res) => {
        const list = res.data || [];
        setValues(prev => {
          const next = { ...prev };
          list.forEach(r => {
            const cid = r.criteria?._id || r.criteria;
            if (cid) next[cid] = r.score;
          });
          return next;
        });
      })
      .catch(() => {});
  }, [selectedEmployee, periodStartDisplay, periodEndDisplay]);

  const handleValueChange = (criteriaId, value) => {
    const v = value === '' ? '' : parseFloat(value);
    setValues(prev => ({ ...prev, [criteriaId]: isNaN(v) ? '' : v }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) {
      alert('Выберите сотрудника');
      return;
    }
    if (!reviewer.trim()) {
      alert('Укажите имя оценщика');
      return;
    }
    const startIso = toYYYYMMDD(periodStartDisplay);
    const endIso = toYYYYMMDD(periodEndDisplay);
    if (!startIso || !endIso) {
      alert('Введите период в формате ДД.ММ.ГГГГ (например 10.02.2026)');
      return;
    }
    if (new Date(endIso) < new Date(startIso)) {
      alert('Дата "по" не может быть раньше даты "с"');
      return;
    }
    setSubmitting(true);
    try {
      const toSend = criteriaInDept.filter(c => values[c._id] !== '' && values[c._id] !== undefined);
      await Promise.all(toSend.map(c =>
        ratingsAPI.create({
          employee: selectedEmployee,
          criteria: c._id,
          score: Number(values[c._id]),
          reviewer: reviewer.trim(),
          periodStart: startIso,
          periodEnd: endIso
        })
      ));
      setSuccess(true);
      setSelectedEmployee('');
      setReviewer('');
      const def = defaultRange();
      setPeriodStartDisplay(def.start);
      setPeriodEndDisplay(def.end);
      const reset = {};
      criteriaInDept.forEach(c => { reset[c._id] = c.norm != null ? c.norm : ''; });
      setValues(reset);
      setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      console.error('Error saving KPI:', error);
      alert(error.response?.data?.message || error.message || 'Ошибка при сохранении');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-2">
          <FiTarget className="text-blue-600 dark:text-blue-400" />
          Выполнение KPI
        </h1>
        <p className="text-business-slate dark:text-gray-400 text-sm sm:text-base">Введите фактические показатели по нормам отдела. Рейтинг сотрудников строится на основе выполнения KPI.</p>
      </div>

      {success && (
        <div className="card bg-green-50 dark:bg-green-900/20 border-l-4 border-green-500 dark:border-green-400">
          <p className="text-green-800 dark:text-green-200 font-semibold">✅ Данные KPI сохранены. Рейтинг обновлён.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
        <div className="card">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Отдел</label>
              <select
                value={selectedDepartment}
                onChange={(e) => {
                  setSelectedDepartment(e.target.value);
                  setSelectedEmployee('');
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
              >
                <option value="">Все отделы</option>
                {departments.map(d => (
                  <option key={d} value={d}>{d || '(без отдела)'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">
                <FiUser className="inline mr-1" /> Сотрудник
              </label>
              <select
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
              >
                <option value="">Выберите сотрудника</option>
                {employeesInDept.map(emp => (
                  <option key={emp._id} value={emp._id}>{emp.name} — {emp.position}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">Оценщик</label>
              <input
                type="text"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                required
                placeholder="Ваше имя"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
              />
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">
                <FiCalendar className="inline mr-1" /> Период (с)
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="ДД.ММ.ГГГГ"
                value={periodStartDisplay}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 8);
                  let formatted = v.slice(0, 2);
                  if (v.length > 2) formatted += '.' + v.slice(2, 4);
                  if (v.length > 4) formatted += '.' + v.slice(4, 8);
                  setPeriodStartDisplay(formatted);
                }}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && !parseDDMMYYYY(v)) {
                    if (v.length >= 6) setPeriodStartDisplay(defaultRange().start);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
                maxLength={10}
              />
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-bold mb-2">
                <FiCalendar className="inline mr-1" /> Период (по)
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="ДД.ММ.ГГГГ"
                value={periodEndDisplay}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 8);
                  let formatted = v.slice(0, 2);
                  if (v.length > 2) formatted += '.' + v.slice(2, 4);
                  if (v.length > 4) formatted += '.' + v.slice(4, 8);
                  setPeriodEndDisplay(formatted);
                }}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && !parseDDMMYYYY(v)) {
                    if (v.length >= 6) setPeriodEndDisplay(defaultRange().end);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
                maxLength={10}
              />
            </div>
          </div>
        </div>

        {selectedDepartment && criteriaInDept.length > 0 && (
          <div className="card">
            <h3 className="text-xl font-bold mb-4 text-business-navy dark:text-blue-200 flex items-center gap-2">
              <FiTrendingUp /> Критерии и нормы (отдел: {selectedDepartment})
            </h3>
            <div className="space-y-4">
              {criteriaInDept.map(criterion => {
                const actual = values[criterion._id];
                const fulfillment = actual !== '' && actual !== undefined && criterion.norm != null
                  ? getFulfillment(Number(actual), criterion)
                  : null;
                return (
                  <div key={criterion._id} className="border-b border-gray-200 dark:border-gray-600 pb-4 last:border-b-0">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex-1 min-w-[200px]">
                        <h4 className="font-semibold text-business-navy dark:text-blue-200">{criterion.name}</h4>
                        {criterion.description && (
                          <p className="text-sm text-business-slate dark:text-gray-400">{criterion.description}</p>
                        )}
                        <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                          Норма: {criterion.norm != null ? `${criterion.norm} ${criterion.normUnit || ''}` : '—'} ({criterion.normDirection === 'less' ? 'меньше — лучше' : 'больше — лучше'})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600 dark:text-gray-400">Факт:</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={actual === '' ? '' : actual}
                          onChange={(e) => handleValueChange(criterion._id, e.target.value)}
                          className="w-28 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-gray-100"
                          placeholder={criterion.norm}
                        />
                        {criterion.normUnit && <span className="text-sm text-gray-500 dark:text-gray-400">{criterion.normUnit}</span>}
                      </div>
                      {fulfillment != null && (
                        <span className={`font-semibold ${fulfillment >= 100 ? 'text-green-600 dark:text-green-400' : fulfillment >= 80 ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-amber-400'}`}>
                          {fulfillment.toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 flex justify-center">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary flex items-center gap-2 px-8 py-3 disabled:opacity-50"
              >
                <FiSave />
                {submitting ? 'Сохранение...' : 'Сохранить показатели KPI'}
              </button>
            </div>
          </div>
        )}

        {selectedDepartment && criteriaInDept.length === 0 && (
          <div className="card text-center py-8 text-amber-700 dark:text-amber-300">
            Для отдела «{selectedDepartment}» пока нет критериев. Добавьте их в разделе Критерии.
          </div>
        )}
      </form>

      {!selectedDepartment && (
        <div className="card text-center py-12">
          <FiTarget className="text-gray-400 dark:text-gray-500 text-5xl mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">Выберите отдел</h3>
          <p className="text-gray-500 dark:text-gray-400">Сначала выберите отдел, затем сотрудника и введите фактические показатели по нормам.</p>
        </div>
      )}
    </div>
  );
};

export default KPIPage;
