import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Link, useLocation } from "react-router-dom";
import { FiHome, FiUsers, FiList, FiTarget, FiTrendingUp, FiLogOut, FiBarChart2, FiUserPlus, FiDollarSign, FiMenu, FiX, FiSun, FiMoon } from "react-icons/fi";

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (path) => location.pathname === path;

  const navItems = [
    { path: "/dashboard", label: "Дашборд", icon: FiHome },
    { path: "/employees", label: "Сотрудники", icon: FiUsers },
    { path: "/criteria", label: "Критерии", icon: FiList },
    { path: "/kpi", label: "Выполнение KPI", icon: FiTarget },
    { path: "/leaderboard", label: "Рейтинг", icon: FiTrendingUp },
    { path: "/analytics", label: "Аналитика", icon: FiBarChart2 },
    { path: "/premium", label: "Премирование", icon: FiDollarSign },
    ...(user?.role === "admin" ? [{ path: "/users", label: "Пользователи", icon: FiUserPlus }] : []),
  ];

  const closeMenu = () => setMenuOpen(false);

  const navLinks = user ? (
    navItems.map((item) => {
      const Icon = item.icon;
      return (
        <Link
          key={item.path}
          to={item.path}
          onClick={closeMenu}
          className={`flex items-center gap-2 px-2.5 sm:px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
            isActive(item.path)
              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200"
              : "text-gray-700 hover:text-business-navy hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
          }`}
        >
          <Icon size={18} className="shrink-0" />
          {item.label}
        </Link>
      );
    })
  ) : null;

  const logoutButton = (
    <button
      type="button"
      onClick={() => { closeMenu(); logout(); }}
      className="flex items-center gap-2 px-2.5 sm:px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 hover:text-business-navy hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white transition-colors min-h-[44px] shrink-0 whitespace-nowrap"
    >
      <FiLogOut size={18} className="shrink-0" />
      Выход
    </button>
  );

  const navContentMobile = user ? (
    <>
      {navLinks}
      {logoutButton}
    </>
  ) : (
    <Link to="/login" className="btn-primary text-sm py-2.5 px-4 min-h-[44px] inline-flex items-center" onClick={closeMenu}>
      Вход
    </Link>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-gray-900 dark:to-slate-800 overflow-x-hidden transition-colors">
      <nav className="bg-white dark:bg-gray-800 shadow-lg border-b border-gray-200 dark:border-gray-700 sticky top-0 z-30 transition-colors">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-6">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <Link to="/dashboard" className="flex items-center shrink-0" onClick={closeMenu}>
              <h1 className="text-xl sm:text-2xl font-bold text-business-navy dark:text-blue-200 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
                <FiTrendingUp className="text-blue-600 dark:text-blue-400 w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
                <span className="hidden sm:inline">RatingSys</span>
                <span className="sm:hidden">RS</span>
              </h1>
            </Link>

            {/* Desktop nav: ссылки и Выход в одной линии, без переноса */}
            <div className="hidden md:flex items-center justify-end gap-1 sm:gap-2 min-w-0 flex-1 flex-nowrap overflow-x-auto">
              {user ? navLinks : (
                <Link to="/login" className="btn-primary text-sm py-2.5 px-4 min-h-[44px] inline-flex items-center" onClick={closeMenu}>
                  Вход
                </Link>
              )}
              {user && logoutButton}
            </div>

            {/* Theme toggle + Mobile menu */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2.5 rounded-lg text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
                title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
              >
                {theme === "dark" ? <FiSun size={20} /> : <FiMoon size={20} />}
              </button>
              <div className="md:hidden">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="p-2.5 rounded-lg text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
                >
                  {menuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile dropdown */}
        {menuOpen && (
          <div className="md:hidden border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg">
            <div className="max-w-[1600px] mx-auto px-3 py-3 flex flex-col gap-1">
              {navContentMobile}
            </div>
          </div>
        )}
      </nav>
      <main className="max-w-[1600px] mx-auto py-4 sm:py-8 pl-6 sm:pl-10 pr-3 sm:pr-4 overflow-x-hidden text-gray-900 dark:text-gray-100">{children}</main>
    </div>
  );
};

export default Layout;
