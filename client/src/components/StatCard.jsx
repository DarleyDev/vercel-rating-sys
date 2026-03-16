import React from 'react';

const StatCard = ({ 
  title, 
  value, 
  icon: Icon, 
  color = 'blue',
  trend,
  subtitle,
  size = 'md'
}) => {
  const colorClasses = {
    blue: 'from-blue-500 to-blue-600',
    green: 'from-green-500 to-green-600',
    purple: 'from-purple-500 to-purple-600',
    orange: 'from-orange-500 to-orange-600',
    red: 'from-red-500 to-red-600',
    yellow: 'from-yellow-500 to-yellow-600'
  };

  const sizeClasses = {
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8'
  };

  return (
    <div className={`bg-gradient-to-r ${colorClasses[color]} rounded-lg text-white ${sizeClasses[size]}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className={`${size === 'sm' ? 'text-xs' : 'text-sm'} opacity-90`}>{title}</p>
          <p className={`${size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-4xl' : 'text-3xl'} font-bold`}>
            {value}
          </p>
          {subtitle && (
            <p className="text-sm opacity-75 mt-1">{subtitle}</p>
          )}
          {trend && (
            <div className={`flex items-center mt-2 text-sm ${
              trend.isPositive ? 'text-green-200' : 'text-red-200'
            }`}>
              <span>{trend.isPositive ? '↑' : '↓'}</span>
              <span className="ml-1">{trend.value}%</span>
            </div>
          )}
        </div>
        {Icon && (
          <Icon className={`${size === 'sm' ? 'text-2xl' : size === 'lg' ? 'text-5xl' : 'text-4xl'} opacity-80`} />
        )}
      </div>
    </div>
  );
};

export default StatCard;
