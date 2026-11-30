# OGE — Telegram Mini App

Персональный онлайн-кабинет для домашних заданий и консультаций.

## Первая версия

- Тёмный адаптивный интерфейс.
- Вход через Telegram Mini App.
- Домашние задания: название, описание, срок, приоритет, статус и заметки.
- Поиск, фильтры, сортировка и календарный список.
- Ссылки на учебные материалы.
- Приватные файловые вложения.
- Supabase PostgreSQL и закрытое хранилище файлов.

## Стек

- Frontend: HTML, CSS, JavaScript, Telegram Web Apps SDK.
- Backend: Node.js 20+, Express.
- Auth: проверка подписи Telegram initData на сервере.
- Data / Storage: Supabase.

## Запуск

См. [docs/SETUP.md](docs/SETUP.md) для настройки Telegram-бота, Supabase и публикации.

Коротко: выполни `supabase/schema.sql`, настрой переменные из `.env.example`, затем запусти `npm install` и `npm start`.

## Следующие версии

- Расписание консультаций.
- Напоминания через Telegram.
- Повторяющиеся встречи и история консультаций.
