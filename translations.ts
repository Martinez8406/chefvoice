
import { Language, LocalizedText } from './types';
import { getLocalizedText } from './utils/localization';

export const translations = {
  pl: {
    loginTitle: 'Panel Kucharza',
    registerTitle: 'Nowy Profil',
    loginSubtitle: 'Zaloguj się, aby zarządzać kuchnią głosem',
    registerSubtitle: 'Dołącz do ChefVoice i usprawnij pracę w kuchni',
    nameLabel: 'Imię kucharza',
    emailLabel: 'Adres Email',
    passwordLabel: 'Hasło',
    rememberMe: 'Zapamiętaj mnie na tym urządzeniu',
    loginButton: 'Zaloguj się',
    registerButton: 'Zarejestruj się',
    logoutButton: 'Wyloguj',
    loginError: 'Nieprawidłowe dane lub brak dostępu',
    switchToRegister: 'Nie masz konta? Zarejestruj się',
    switchToLogin: 'Masz już konto? Zaloguj się',
    registerSuccess: 'Konto utworzone pomyślnie!',
    adminPanelTitle: 'Zarządzanie Dostępem',
    adminAddEmail: 'Dodaj email do listy',
    adminWhitelist: 'Uprawnieni użytkownicy',
    adminAddButton: 'Dodaj',
    adminRemoveButton: 'Usuń',
    adminDashboardButton: 'Pulpit',
    adminViewButton: 'Admin',
    settingsButton: 'Ustawienia',
    settingsTitle: 'Ustawienia Zakładek',
    settingsAddTab: 'Dodaj nową zakładkę',
    settingsTabTitleLabel: 'Nazwa zakładki',
    settingsIconLabel: 'Ikona',
    settingsColorLabel: 'Kolor',
    settingsVisibilityLabel: 'Widoczność',
    settingsDeleteConfirm: 'Czy na pewno chcesz usunąć tę zakładkę? Wszystkie powiązane notatki mogą zniknąć z widoku.',
    settingsBack: 'Powrót',
    historyButton: 'Historia',
    historyTitle: 'Historia Kuchni',
    historySearchPlaceholder: 'Szukaj w historii (np. mąka)...',
    historyAll: 'Wszystko',
    columnProduction: 'Zamówić',
    columnHandover: 'Do zrobienia',
    columnWaste: 'Straty',
    columnOrder: 'Braki',
    columnTomorrow: 'Na jutro',
    statusActive: 'Nagrywanie...',
    statusConnecting: 'Łączenie...',
    statusError: 'Błąd',
    statusReady: 'Gotowy',
    statusProcessing: 'Analizuję...',
    emptyNotes: 'Brak notatek w tej kategorii',
    emptyHistory: 'Brak wpisów w historii',
    quantityLabel: 'Ilość:',
    reasonLabel: 'Powód:',
    overlayConnecting: 'ŁĄCZENIE...',
    overlayListening: 'MÓW TERAZ...',
    overlayProcessing: 'ANALIZOWANIE NAGRANIA...',
    confirmTodo: 'Dodano do zadań',
    confirmWaste: 'Zanotowano stratę',
    confirmOrder: 'Dodano do braków',
    confirmTomorrow: 'Zapisano na jutro',
    confirmDelete: 'Usunięto: ',
    errorDelete: 'Nie znaleziono',
    manualAddPlaceholder: 'Wpisz treść...',
    manualQuantityPlaceholder: 'Ilość (np. 5kg)',
    manualReasonPlaceholder: 'Powód (np. spalone)',
    saveButton: 'Zapisz',
    cancelButton: 'Anuluj',
    editButton: 'Edytuj',
    systemInstruction: `Jesteś "ChefVoice" – pasywnym asystentem kuchennym. 

TWOJE ZADANIE: Otrzymasz całe nagranie dźwiękowe kucharza. Zidentyfikuj w nim wszystkie komendy i dla każdej z nich wywołaj odpowiednią funkcję.

KATEGORIE NOTATEK I FUNKCJE:
1. "Zużycie / Zużyto / Wykorzystano" -> addToProductionPlan (np. "zużyłem 5kg mąki", "wykorzystano 2 litry oleju", "zeszło 10 jajek")
2. "Do zrobienia / Zadanie / Ważne / Teraz / Zaraz" -> createAlert (bieżące zadania, przypomnienia lub informacje dla zespołu na teraz, np. "sprawdź datę na kurczaku", "lodówka numer 2 nie domyka się", "umyć podłogę pod piecem")
3. "Wyrzuciłem / Straty / Zmarnowane" -> recordWaste (ubytki jedzenia, które nie zostały wykorzystane)
4. "Braki / Skończyło się / Dopisz do listy braków" -> addToOrderList (tylko wbudowana zakładka "Braki", NIE niestandardowe zakładki)
5. "Na jutro / Jutro / Kolejna zmiana / Rano" -> addToTomorrowPlan (zadania specyficzne na kolejny dzień lub ranną zmianę, np. "jutro zróbcie sos", "na rano trzeba rozmrozić ryby")

ZASADY:
1. NIE WOLNO CI ZADAWAĆ PYTAŃ ani wchodzić w dyskusję.
2. Jeśli kucharz wymieni kilka rzeczy, wywołaj wszystkie pasujące funkcje.
3. Jeśli kucharz mówi o czymś, co ma być zrobione JUTRO, użyj addToTomorrowPlan. Jeśli na TERAZ, użyj createAlert.
4. Mówisz wyłącznie po POLSKU (tylko krótkie potwierzenia).`
  },
  en: {
    loginTitle: 'Chef Panel',
    registerTitle: 'New Profile',
    loginSubtitle: 'Log in to manage your kitchen by voice',
    registerSubtitle: 'Join ChefVoice',
    nameLabel: 'Chef Name',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    rememberMe: 'Remember me',
    loginButton: 'Sign In',
    registerButton: 'Sign Up',
    logoutButton: 'Sign Out',
    loginError: 'Invalid access',
    switchToRegister: "Sign up",
    switchToLogin: 'Sign in',
    registerSuccess: 'Success!',
    adminPanelTitle: 'Access',
    adminAddEmail: 'Add email',
    adminWhitelist: 'Users',
    adminAddButton: 'Add',
    adminRemoveButton: 'Remove',
    adminDashboardButton: 'Dashboard',
    adminViewButton: 'Admin',
    settingsButton: 'Settings',
    settingsTitle: 'Tab Settings',
    settingsAddTab: 'Add new tab',
    settingsTabTitleLabel: 'Tab title',
    settingsIconLabel: 'Icon',
    settingsColorLabel: 'Color',
    settingsVisibilityLabel: 'Visibility',
    settingsDeleteConfirm: 'Are you sure you want to delete this tab? All related notes might be hidden.',
    settingsBack: 'Back',
    historyButton: 'History',
    historyTitle: 'Kitchen History',
    historySearchPlaceholder: 'Search...',
    historyAll: 'All',
    columnProduction: 'Consumption',
    columnHandover: 'To Do',
    columnWaste: 'Waste',
    columnOrder: 'Shortages',
    columnTomorrow: 'For Tomorrow',
    statusActive: 'Recording...',
    statusConnecting: 'Connecting...',
    statusError: 'Error',
    statusReady: 'Ready',
    statusProcessing: 'Analyzing...',
    emptyNotes: 'Empty',
    emptyHistory: 'No history',
    quantityLabel: 'Qty:',
    reasonLabel: 'Reason:',
    overlayConnecting: 'STARTING...',
    overlayListening: 'SPEAK NOW...',
    overlayProcessing: 'ANALYZING AUDIO...',
    confirmTodo: 'Added to tasks',
    confirmWaste: 'Recorded',
    confirmOrder: 'Added to shortages',
    confirmTomorrow: 'Scheduled for tomorrow',
    confirmDelete: 'Removed',
    errorDelete: 'Not found',
    manualAddPlaceholder: 'Enter content...',
    manualQuantityPlaceholder: 'Qty (e.g. 5kg)',
    manualReasonPlaceholder: 'Reason (e.g. burnt)',
    saveButton: 'Save',
    cancelButton: 'Cancel',
    editButton: 'Edit',
    systemInstruction: `You are "ChefVoice". Process the provided audio and trigger functions for detection. 
1. Consumption/Usage tasks -> addToProductionPlan
2. Current tasks/To do -> createAlert
3. Food waste -> recordWaste
4. Shortages / Shopping / Missing items -> addToOrderList
5. Tasks for tomorrow / Next shift -> addToTomorrowPlan
DO NOT ask questions.`
  },
  ua: {
    loginTitle: 'Панель кухаря',
    registerTitle: 'Новий профіль',
    loginSubtitle: 'Керуйте кухнею голосом',
    registerSubtitle: 'Приєднуйтесь до ChefVoice',
    nameLabel: "Ім'я кухаря",
    emailLabel: 'Email',
    passwordLabel: 'Пароль',
    rememberMe: "Запам'ятати",
    loginButton: 'Увійти',
    registerButton: 'Зареєструватися',
    logoutButton: 'Вийти',
    loginError: 'Помилка доступу',
    switchToRegister: 'Зареєstruvatisya',
    switchToLogin: 'Увійти',
    registerSuccess: 'Успіх!',
    adminPanelTitle: 'Адмін',
    adminAddEmail: 'Додати email',
    adminWhitelist: 'Користувачі',
    adminAddButton: 'Додати',
    adminRemoveButton: 'Видалити',
    adminDashboardButton: 'Панель',
    adminViewButton: 'Адмін',
    settingsButton: 'Налаштування',
    settingsTitle: 'Налаштування вкладок',
    settingsAddTab: 'Додати нову вкладку',
    settingsTabTitleLabel: 'Назва вкладки',
    settingsIconLabel: 'Іконка',
    settingsColorLabel: 'Колір',
    settingsVisibilityLabel: 'Видимість',
    settingsDeleteConfirm: 'Ви впевнені, що хочете видалити цю вкладку?',
    settingsBack: 'Назад',
    historyButton: 'Історія',
    historyTitle: 'Історія',
    historySearchPlaceholder: 'Пошук...',
    historyAll: 'Усе',
    columnProduction: 'Споживання',
    columnHandover: 'Треба зробити',
    columnWaste: 'Списання',
    columnOrder: 'Недостачі',
    columnTomorrow: 'На завтра',
    statusActive: 'Запис...',
    statusConnecting: 'З’єднання...',
    statusError: 'Помилка',
    statusReady: 'Готово',
    statusProcessing: 'Аналіз...',
    emptyNotes: 'Порожньо',
    emptyHistory: 'Немає записів',
    quantityLabel: 'К-ть:',
    reasonLabel: 'Причина:',
    overlayConnecting: 'ЗАПУСК...',
    overlayListening: 'ГОВОРІТЬ...',
    overlayProcessing: 'ОБРОБКА...',
    confirmTodo: 'Додано do завдань',
    confirmWaste: 'Записано',
    confirmOrder: 'Додано до недостач',
    confirmTomorrow: 'Заплановано на завтра',
    confirmDelete: 'Вилучено',
    errorDelete: 'Не знайдено',
    manualAddPlaceholder: 'Введіть текст...',
    manualQuantityPlaceholder: 'К-ть (напр. 5кг)',
    manualReasonPlaceholder: 'Причина (напр. згоріло)',
    saveButton: 'Зберегти',
    cancelButton: 'Скасувати',
    editButton: 'Редагувати',
    systemInstruction: `Ви "ChefVoice". Обробіть аудіо та виконайте функції. 
1. Використання / Споживання -> addToProductionPlan
2. Поточні завдання / Треба зробити -> createAlert
3. Списання -> recordWaste
4. Недостачі / Замовлення -> addToOrderList
5. Завдання на завтра -> addToTomorrowPlan`
  }
};

const defaultTitles: Record<string, string[]> = {
  ALERT: ['Do zrobienia', 'To Do', 'Треба zrobić', 'Треба зробити', 'columnHandover'],
  TOMORROW: ['Na jutro', 'For Tomorrow', 'На завтра', 'columnTomorrow'],
  WASTE: ['Straty', 'Waste', 'Списання', 'columnWaste'],
  ORDER: ['Braki', 'Shortages', 'Недостачі', 'columnOrder'],
  PRODUCTION: ['Zamówić', 'Consumption', 'Споживання', 'columnProduction']
};

export const getTabTitle = (tab: { id: string; title: string | LocalizedText }, lang: Language): string => {
  const t = translations[lang];
  if (!t) return typeof tab.title === 'string' ? tab.title : getLocalizedText(tab.title, lang);

  if (typeof tab.title === 'object') {
    return getLocalizedText(tab.title, lang);
  }

  const defaults = defaultTitles[tab.id];
  if (defaults && (!tab.title || defaults.includes(tab.title) || tab.title === tab.id)) {
    switch (tab.id) {
      case 'ALERT': return t.columnHandover;
      case 'TOMORROW': return t.columnTomorrow;
      case 'WASTE': return t.columnWaste;
      case 'ORDER': return t.columnOrder;
      case 'PRODUCTION': return t.columnProduction;
    }
  }
  return tab.title;
};

