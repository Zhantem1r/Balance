import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 45000 });

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data;
    if (body?.errors) return Object.values(body.errors).flat().join(' ');
    if (error.response?.status === 429) return 'Слишком много запросов. Повторите через минуту.';
    return body?.detail || body?.title || (error.response ? 'Не удалось выполнить действие.' : 'Нет связи с сервером. Попробуйте ещё раз.');
  }
  return 'Не удалось выполнить действие.';
}

export function localDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function formatDate(date: string, locale = 'ru', options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(locale, options).format(new Date(date + 'T12:00:00'));
}

export const number = (value: number, digits = 0) => new Intl.NumberFormat(document.documentElement.lang || 'ru', { maximumFractionDigits: digits }).format(value);

