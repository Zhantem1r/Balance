import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { extraEn, extraKk } from './phrases';

const ru = {
  dashboard:'Обзор', diet:'Мой рацион', diary:'Дневник питания', catalog:'Каталог продуктов',
  chat:'AI-диетолог', plans:'План питания', water:'Водный баланс', activity:'Активность',
  progress:'Мой прогресс', calculators:'Калькуляторы', shopping:'Список покупок', favorites:'Избранное',
  settings:'Настройки', admin:'Администрирование', home:'Главная', tracking:'ОТСЛЕЖИВАНИЕ', tools:'ИНСТРУМЕНТЫ',
  addFood:'Добавить еду', calories:'Калории', protein:'Белки', fat:'Жиры', carbs:'Углеводы', kcal:'ккал', grams:'г',
  breakfast:'Завтрак', lunch:'Обед', dinner:'Ужин', snack:'Перекус', today:'Сегодня', save:'Сохранить',
  cancel:'Отмена', loading:'Загрузка…', empty:'Пока нет записей', remove:'Удалить', edit:'Изменить', add:'Добавить',
  search:'Поиск', theme:'Переключить тему', notifications:'Уведомления', signIn:'Войти', signOut:'Выйти',
  greeting:'Доброе утро, {{name}}!', afternoon:'Добрый день, {{name}}!', evening:'Добрый вечер, {{name}}!',
  overview:'Вот как выглядит ваш баланс сегодня.', heroTitle:'Маленькие шаги, большие перемены',
  heroDescription:'Планируйте питание, следите за привычками и двигайтесь к своей цели в комфортном темпе.',
  openPlan:'Открыть план питания', dailyBalance:'Дневной баланс', waterToday:'Вода сегодня', weightGoal:'Цель по весу',
  remaining:'Осталось', consumed:'Съедено', goal:'Цель', logged:'Записано', mealToday:'Приёмы пищи', weightTrend:'Динамика веса',
  details:'Подробнее', guest:'Гость', demo:'Демо', viewDiary:'Открыть дневник', recordWeight:'Записать вес',
  recordWater:'Добавить воду', account:'Аккаунт', slogan:'Твой баланс — твое здоровье', kg:'кг', ml:'мл',
  loginForChanges:'Войдите, чтобы сохранять свои записи', recommendation:'Рекомендация дня',
  recommendationText:'Добавьте к следующему приёму пищи источник клетчатки, если он подходит вашим предпочтениям.',
  heroLabel:'ВАШ ЗДОРОВЫЙ РИТМ', noMeals:'Добавьте первый продукт', noWeight:'Запишите вес, чтобы увидеть динамику.',
  weightNow:'Текущий вес', dailyGoal:'Дневная цель', overGoal:'Сверх цели', loggedToday:'Сегодня записано',
  demoNotice:'Пример данных', last7:'Последние 7 дней', noNotifications:'Новых уведомлений нет',
};
type Key = keyof typeof ru;
const en: Record<Key,string> = {
  dashboard:'Overview', diet:'My nutrition', diary:'Food diary', catalog:'Food catalog', chat:'AI nutrition coach',
  plans:'Meal plan', water:'Hydration', activity:'Activity', progress:'My progress', calculators:'Calculators', shopping:'Shopping list',
  favorites:'Favorites', settings:'Settings', admin:'Administration', home:'Home', tracking:'TRACKING', tools:'TOOLS',
  addFood:'Log food', calories:'Calories', protein:'Protein', fat:'Fat', carbs:'Carbohydrates', kcal:'kcal', grams:'g',
  breakfast:'Breakfast', lunch:'Lunch', dinner:'Dinner', snack:'Snack', today:'Today', save:'Save', cancel:'Cancel', loading:'Loading…',
  empty:'No records yet', remove:'Delete', edit:'Edit', add:'Add', search:'Search', theme:'Toggle theme', notifications:'Notifications',
  signIn:'Sign in', signOut:'Sign out', greeting:'Good morning, {{name}}!', afternoon:'Good afternoon, {{name}}!', evening:'Good evening, {{name}}!',
  overview:'Here’s your balance for today.', heroTitle:'Small steps, big changes', heroDescription:'Plan meals, track habits, and move toward your goal at your own pace.',
  openPlan:'Open meal plan', dailyBalance:'Daily balance', waterToday:'Water today', weightGoal:'Weight goal', remaining:'Remaining',
  consumed:'Logged', goal:'Goal', logged:'Logged', mealToday:'Meals today', weightTrend:'Weight trend', details:'Details',
  guest:'Guest', demo:'Demo', viewDiary:'Open diary', recordWeight:'Log weight', recordWater:'Log water', account:'Account',
  slogan:'Find your healthy balance', kg:'kg', ml:'ml', loginForChanges:'Sign in to save your records', recommendation:'Tip of the day',
  recommendationText:'Consider adding a source of fiber to your next meal if it suits your preferences.', heroLabel:'YOUR HEALTHY RHYTHM',
  noMeals:'Log your first food', noWeight:'Log your weight to see the trend.', weightNow:'Current weight', dailyGoal:'Daily goal',
  overGoal:'Above goal', loggedToday:'Logged today', demoNotice:'Sample data', last7:'Last 7 days', noNotifications:'No new notifications',
};
const kk: Record<Key,string> = {
  dashboard:'Шолу', diet:'Менің рационым', diary:'Тамақ күнделігі', catalog:'Өнімдер каталогы', chat:'AI-диетолог',
  plans:'Тамақтану жоспары', water:'Су теңгерімі', activity:'Белсенділік', progress:'Менің нәтижем', calculators:'Калькуляторлар',
  shopping:'Сатып алу тізімі', favorites:'Таңдаулылар', settings:'Баптаулар', admin:'Басқару', home:'Басты бет', tracking:'БАҚЫЛАУ', tools:'ҚҰРАЛДАР',
  addFood:'Тағам қосу', calories:'Калория', protein:'Ақуыз', fat:'Май', carbs:'Көмірсу', kcal:'ккал', grams:'г',
  breakfast:'Таңғы ас', lunch:'Түскі ас', dinner:'Кешкі ас', snack:'Тіскебасар', today:'Бүгін', save:'Сақтау', cancel:'Бас тарту',
  loading:'Жүктелуде…', empty:'Әзірге жазба жоқ', remove:'Жою', edit:'Өзгерту', add:'Қосу', search:'Іздеу', theme:'Тақырыпты ауыстыру',
  notifications:'Хабарландырулар', signIn:'Кіру', signOut:'Шығу', greeting:'Қайырлы таң, {{name}}!', afternoon:'Қайырлы күн, {{name}}!',
  evening:'Қайырлы кеш, {{name}}!', overview:'Бүгінгі теңгеріміңіз.', heroTitle:'Кіші қадамдар, үлкен өзгерістер',
  heroDescription:'Тамақты жоспарлаңыз, әдеттерді бақылаңыз және мақсатыңызға өз қарқыныңызбен жетіңіз.',
  openPlan:'Тамақтану жоспарын ашу', dailyBalance:'Күнделікті теңгерім', waterToday:'Бүгін ішкен су', weightGoal:'Салмақ мақсаты',
  remaining:'Қалды', consumed:'Тұтынылды', goal:'Мақсат', logged:'Жазылды', mealToday:'Бүгінгі ас', weightTrend:'Салмақ өзгерісі',
  details:'Толығырақ', guest:'Қонақ', demo:'Демо', viewDiary:'Күнделікті ашу', recordWeight:'Салмақты жазу', recordWater:'Суды қосу',
  account:'Есептік жазба', slogan:'Тепе-теңдік — денсаулық кепілі', kg:'кг', ml:'мл', loginForChanges:'Жазбаларды сақтау үшін кіріңіз',
  recommendation:'Күн кеңесі', recommendationText:'Келесі асқа өзіңізге сәйкес келетін жасұнық көзін қосуды қарастырыңыз.',
  heroLabel:'СІЗДІҢ САЛАУАТТЫ ЫРҒАҒЫҢЫЗ', noMeals:'Алғашқы тағамды қосыңыз', noWeight:'Өзгерісті көру үшін салмақты жазыңыз.',
  weightNow:'Қазіргі салмақ', dailyGoal:'Күндік мақсат', overGoal:'Мақсаттан артық', loggedToday:'Бүгін жазылды',
  demoNotice:'Үлгі деректер', last7:'Соңғы 7 күн', noNotifications:'Жаңа хабарландыру жоқ',
};
void i18n.use(initReactI18next).init({ lng: localStorage.getItem('balance-language') || 'ru', fallbackLng:'ru',
  resources: { ru:{translation:ru}, en:{translation:{...en,...extraEn}}, kk:{translation:{...kk,...extraKk}} },
  keySeparator:false, nsSeparator:false, interpolation:{escapeValue:false} });
i18n.on('languageChanged', lang => { document.documentElement.lang = lang; localStorage.setItem('balance-language', lang); });
document.documentElement.lang = i18n.language || 'ru';
export default i18n;

