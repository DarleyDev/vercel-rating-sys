# Система рейтинга сотрудников

Веб-приложение для расчета и управления рейтингом сотрудников с современным интерфейсом и аналитикой.

## 🚀 Возможности

- **Управление сотрудниками**: Добавление, редактирование, удаление сотрудников
- **Критерии оценки**: Гибкая система критериев с настраиваемыми весами
- **Оценка сотрудников**: Удобная форма оценки с визуальными индикаторами
- **Аналитика и отчеты**: Детальная аналитика с графиками и статистикой
- **Рейтинги**: Система лидеров с топ-performers
- **Ролевая модель**: Admin, Manager, Employee роли
- **Экспорт данных**: CSV и PDF отчеты
- **Responsive дизайн**: Адаптивный интерфейс для всех устройств

## 🛠️ Технологический стек

### Backend
- **Node.js** + **Express.js**
- **MongoDB** + **Mongoose**
- **JWT** аутентификация
- **bcryptjs** для хеширования паролей
- **PDFKit** для генерации отчетов
- **Helmet**, **CORS**, **Rate Limiting** для безопасности

### Frontend
- **React 18** + **Vite**
- **React Router** для навигации
- **TailwindCSS** для стилизации
- **Recharts** для графиков
- **React Icons** для иконок
- **Axios** для HTTP запросов

### DevOps
- **Docker** + **Docker Compose**
- **Nginx** как reverse proxy
- **Production-ready** конфигурация

## 📋 Требования

- Node.js 18+
- MongoDB 7.0+
- Docker & Docker Compose (опционально)

## 🚀 Быстрый старт

### С Docker (рекомендуется)

1. **Клонируйте репозиторий:**
```bash
git clone <repository-url>
cd employee-rating-system
```

2. **Запустите MongoDB:**
```bash
docker-compose -f docker-compose-mongo.yml up -d
```

3. **Запустите приложение:**
```bash
docker-compose up -d
```

4. **Доступ к приложению:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000
- MongoDB Compass: `mongodb://root:rootpass@localhost:27017` (база: `employee_rating`)

**Сохранение данных при перезапуске:** данные MongoDB хранятся в томе `rating_mongodb_data`. Чтобы сотрудники и другие данные не пропадали после перезапуска, останавливайте контейнеры **без** флага `-v`: `docker compose down`, затем `docker compose up -d`. Флаг `-v` удаляет тома и очищает базу.

### Локальная разработка

1. **Установите зависимости:**
```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

2. **Запустите MongoDB:**
```bash
docker-compose -f docker-compose-mongo.yml up -d
```

3. **Запустите приложения:**
```bash
# Backend (в терминале 1)
cd server
npm run dev

# Frontend (в терминале 2)
cd client
npm run dev
```

## 🔐 Данные для входа

По умолчанию создается пользователь:
- **Логин**: `admin`
- **Пароль**: `pass`

После первого входа используйте `/api/seed` для добавления тестовых данных.

## 📁 Структура проекта

```
employee-rating-system/
├── server/                 # Backend приложение
│   ├── models/            # Mongoose модели
│   ├── routes/            # API маршруты
│   ├── middleware/        # Middleware функции
│   ├── utils/             # Утилиты
│   ├── tests/             # Тесты
│   └── server.js          # Главный файл сервера
├── client/                # Frontend приложение
│   ├── src/
│   │   ├── components/    # React компоненты
│   │   ├── pages/         # Страницы
│   │   ├── context/       # React Context
│   │   ├── services/      # API сервисы
│   │   └── hooks/         # Custom hooks
│   └── public/            # Статические файлы
├── docs/                  # Документация
├── docker-compose.yml     # Docker конфигурация
└── README.md             # Этот файл
```

## 🧪 Тестирование

### Backend тесты
```bash
cd server
npm test                    # Запустить все тесты
npm run test:watch         # Запустить в watch режиме
npm run test:coverage      # Запустить с покрытием кода
```

### Frontend тесты
```bash
cd client
npm test                   # Запустить тесты
npm run test:coverage      # Покрытие кода
```

## 📊 API Документация

Полная документация API доступна в [docs/API.md](docs/API.md)

Основные эндпоинты:
- `POST /api/auth/login` - Аутентификация
- `GET /api/employees` - Получение сотрудников
- `POST /api/ratings` - Создание оценки
- `GET /api/analytics/*` - Аналитика
- `GET /api/reports/*` - Отчеты

## 🚀 Production развертывание

Подробное руководство по развертыванию в [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

### Краткая инструкция

1. **Настройте переменные окружения:**
```bash
cp .env.example .env
# Отредактируйте .env с вашими значениями
```

2. **Запустите в production режиме:**
```bash
docker-compose -f docker-compose.prod.yml up -d
```

3. **Настройте Nginx** (если необходимо)

## 🔧 Конфигурация

### Переменные окружения

```bash
# MongoDB
MONGO_URI=mongodb://username:password@host:port/database

# JWT
JWT_SECRET=your_very_secure_secret_key
JWT_EXPIRE=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Frontend
VITE_API_URL=http://localhost:5000
```

## 📈 Особенности

### Безопасность
- JWT токены с истечением срока действия
- Хеширование паролей bcrypt
- Rate limiting для API
- CORS защита
- Helmet.js для security headers

### Производительность
- Сжатие Gzip
- Кэширование статических ресурсов
- Оптимизированные запросы к MongoDB
- Lazy loading компонентов

### UI/UX
- Современный дизайн с TailwindCSS
- Интерактивные графики с Recharts
- Адаптивный дизайн
- Индикаторы загрузки
- Уведомления об ошибках

## 🤝 Вклад в проект

1. Fork репозитория
2. Создайте feature ветку (`git checkout -b feature/AmazingFeature`)
3. Commit ваши изменения (`git commit -m 'Add some AmazingFeature'`)
4. Push в ветку (`git push origin feature/AmazingFeature`)
5. Откройте Pull Request

## 📝 Лицензия

Этот проект лицензирован под MIT License - см. [LICENSE](LICENSE) файл для деталей.

## 🆘 Поддержка

Если у вас есть вопросы или проблемы:

1. Проверьте [документацию](docs/)
2. Поищите в [issues](../../issues)
3. Создайте новый [issue](../../issues/new)

## 🗺️ Roadmap

- [ ] Мобильное приложение
- [ ] Интеграция с Slack/Teams
- [ ] Продвинутая аналитика с ML
- [ ] Мультиязычность
- [ ] Темная тема
- [ ] Real-time уведомления

---

**Разработано для дипломной работы по теме "РАЗРАБОТКА ВЕБ-ПРИЛОЖЕНИЯ СИСТЕМЫ РАСЧЕТА РЕЙТИНГА СОТРУДНИКОВ"**
# vercel-rating-sys
