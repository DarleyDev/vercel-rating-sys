import { useAuth } from "../context/AuthContext";
import { Link, useLocation } from "react-router-dom";
import { FiHome, FiUsers, FiList, FiTarget, FiTrendingUp, FiLogOut, FiBarChart2, FiUserPlus } from "react-icons/fi";

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  const navItems = [
    { path: "/dashboard", label: "Дашборд", icon: FiHome },
    { path: "/employees", label: "Сотрудники", icon: FiUsers },
    { path: "/criteria", label: "Критерии", icon: FiList },
    { path: "/kpi", label: "Выполнение KPI", icon: FiTarget },
    { path: "/leaderboard", label: "Рейтинг", icon: FiTrendingUp },
    { path: "/analytics", label: "Аналитика", icon: FiBarChart2 },
    ...(user?.role === "admin" ? [{ path: "/users", label: "Пользователи", icon: FiUserPlus }] : []),
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <nav className="bg-white shadow-lg border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-business-navy flex items-center gap-2">
                <FiTrendingUp className="text-blue-600" />
                RatingSys
              </h1>
            </div>
            <div className="flex items-center space-x-2">
              {user ? (
                <>
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive(item.path)
                            ? "bg-blue-100 text-blue-700"
                            : "text-gray-700 hover:text-business-navy hover:bg-gray-100"
                        }`}
                      >
                        <Icon size={16} />
                        {item.label}
                      </Link>
                    );
                  })}
                  <button
                    onClick={logout}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <FiLogOut size={16} />
                    Выход
                  </button>
                </>
              ) : (
                <Link to="/login" className="btn-primary text-sm">
                  Вход
                </Link>
              )}
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto py-8 px-4">{children}</main>
    </div>
  );
};

export default Layout;
