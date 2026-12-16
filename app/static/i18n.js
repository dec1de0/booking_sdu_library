"use strict";

const messages = {
  language: {"ru": "Язык интерфейса", "kk": "Интерфейс тілі", "en": "Interface language"},
  nav: {"ru": "Навигация", "kk": "Навигация", "en": "Navigation"},
  rooms: {"ru": "Помещения", "kk": "Бөлмелер", "en": "Rooms"},
  mine: {"ru": "Мои брони", "kk": "Броньдарым", "en": "My bookings"},
  signIn: {"ru": "Войти", "kk": "Кіру", "en": "Sign in"},
  signOut: {"ru": "Выйти", "kk": "Шығу", "en": "Sign out"},
  heroFirst: {"ru": "Бронирование", "kk": "Бөлмелерді", "en": "Room"},
  heroSecond: {"ru": "помещений", "kk": "броньдау", "en": "booking"},
  intro: {"ru": "Найдите место для групповой работы, встречи или лекции в библиотеке SDU.", "kk": "SDU кітапханасынан топтық жұмысқа, кездесуге немесе дәріске арналған бөлме табыңыз.", "en": "Find a space for group work, meetings or lectures at the SDU library."},
  chooseMap: {"ru": "Выбрать на плане", "kk": "Жоспардан таңдау", "en": "Choose on the map"},
  hallPhoto: {"ru": "Конференц-зал библиотеки", "kk": "Кітапхананың конференц-залы", "en": "Library conference hall"},
  plan: {"ru": "План библиотеки", "kk": "Кітапхана жоспары", "en": "Library floor plan"},
  planHint: {"ru": "Нажмите на помещение, чтобы выбрать время.", "kk": "Уақытты таңдау үшін бөлмені басыңыз.", "en": "Select a room to choose a time."},
  mapFloor: {"ru": "Этаж на плане", "kk": "Жоспардағы қабат", "en": "Map floor"},
  floorPlan: {"ru": "Схема этажа", "kk": "Қабат сызбасы", "en": "Floor layout"},
  mapRooms: {"ru": "Помещения на плане", "kk": "Жоспардағы бөлмелер", "en": "Rooms on this floor"},
  catalogue: {"ru": "Каталог помещений", "kk": "Бөлмелер каталогы", "en": "Room catalogue"},
  filter: {"ru": "Фильтр по этажу", "kk": "Қабат бойынша сүзгі", "en": "Filter by floor"},
  addRoom: {"ru": "Добавить помещение", "kk": "Бөлме қосу", "en": "Add room"},
  close: {"ru": "Закрыть", "kk": "Жабу", "en": "Close"},
  invalid: {"ru": "Проверьте введённые значения.", "kk": "Енгізілген деректерді тексеріңіз.", "en": "Check the values you entered."},
  network: {"ru": "Не удалось связаться с сервером.", "kk": "Серверге қосылу мүмкін болмады.", "en": "Could not reach the server."},
  wait: {"ru": "Подождите…", "kk": "Күте тұрыңыз…", "en": "Please wait…"},
  registerTitle: {"ru": "Регистрация", "kk": "Тіркелу", "en": "Registration"},
  loginTitle: {"ru": "Вход в библиотеку", "kk": "Кітапхана жүйесіне кіру", "en": "Library sign-in"},
  email: {"ru": "Почта SDU", "kk": "SDU поштасы", "en": "SDU email"},
  password: {"ru": "Пароль", "kk": "Құпиясөз", "en": "Password"},
  register: {"ru": "Зарегистрироваться", "kk": "Тіркелу", "en": "Register"},
  loginTab: {"ru": "Вход", "kk": "Кіру", "en": "Sign in"},
  emailDomain: {"ru": "Введите адрес с доменом @sdu.edu.kz", "kk": "@sdu.edu.kz доменіндегі мекенжайды енгізіңіз", "en": "Enter an address ending in @sdu.edu.kz"},
  show: {"ru": "Показать", "kk": "Көрсету", "en": "Show"},
  hide: {"ru": "Скрыть", "kk": "Жасыру", "en": "Hide"},
  date: {"ru": "Дата", "kk": "Күні", "en": "Date"},
  time: {"ru": "Время · Алматы", "kk": "Уақыты · Алматы", "en": "Time · Almaty"},
  partySize: {"ru": "Число участников", "kk": "Қатысушылар саны", "en": "Number of participants"},
  book: {"ru": "Забронировать", "kk": "Броньдау", "en": "Book room"},
  scheduleLoading: {"ru": "Загрузка расписания…", "kk": "Кесте жүктелуде…", "en": "Loading schedule…"},
  noSlots: {"ru": "Свободных слотов нет. Выберите другую дату.", "kk": "Бос уақыт жоқ. Басқа күнді таңдаңыз.", "en": "No times are available. Choose another date."},
  booked: {"ru": "Помещение забронировано.", "kk": "Бөлме броньдалды.", "en": "Room booked."},
  editRoom: {"ru": "Изменить помещение", "kk": "Бөлмені өзгерту", "en": "Edit room"},
  newRoom: {"ru": "Новое помещение", "kk": "Жаңа бөлме", "en": "New room"},
  name: {"ru": "Название", "kk": "Атауы", "en": "Name"},
  type: {"ru": "Тип", "kk": "Түрі", "en": "Type"},
  group: {"ru": "Комната для групп", "kk": "Топтық жұмыс бөлмесі", "en": "Group study room"},
  conference: {"ru": "Конференц-зал", "kk": "Конференц-зал", "en": "Conference hall"},
  floor: {"ru": "Этаж", "kk": "Қабат", "en": "Floor"},
  save: {"ru": "Сохранить", "kk": "Сақтау", "en": "Save"},
  removeRoom: {"ru": "Удалить помещение", "kk": "Бөлмені жою", "en": "Remove room"},
  confirmRemove: {"ru": "Удалить помещение из каталога?", "kk": "Бөлмені каталогтан жоясыз ба?", "en": "Remove this room from the catalogue?"},
  chooseTime: {"ru": "Выбрать время", "kk": "Уақытты таңдау", "en": "Choose a time"},
  edit: {"ru": "Изменить", "kk": "Өзгерту", "en": "Edit"},
  cancelled: {"ru": "Отменена", "kk": "Күші жойылды", "en": "Cancelled"},
  confirmed: {"ru": "Подтверждена", "kk": "Расталды", "en": "Confirmed"},
  cancelBooking: {"ru": "Отменить бронь", "kk": "Броньды жою", "en": "Cancel booking"},
  confirmCancel: {"ru": "Отменить эту бронь?", "kk": "Осы броньды жоясыз ба?", "en": "Cancel this booking?"},
  reading: {"ru": "Читальный зал", "kk": "Оқу залы", "en": "Reading room"},
  noMapRooms: {"ru": "На плане нет помещений для бронирования.", "kk": "Жоспарда броньдауға болатын бөлмелер жоқ.", "en": "There are no bookable rooms on this map."},
  allFloors: {"ru": "Все этажи", "kk": "Барлық қабаттар", "en": "All floors"},
  loading: {"ru": "Загрузка…", "kk": "Жүктелуде…", "en": "Loading…"},
  emptyFloor: {"ru": "На этом этаже пока нет помещений.", "kk": "Бұл қабатта әзірге бөлмелер жоқ.", "en": "There are no rooms on this floor yet."},
  emptyBookings: {"ru": "У вас пока нет бронирований.", "kk": "Әзірге броньдарыңыз жоқ.", "en": "You have no bookings yet."},
  roomMissing: {"ru": "Помещение не найдено", "kk": "Бөлме табылмады", "en": "Room not found"},
  roomInUse: {"ru": "У помещения есть действующая бронь", "kk": "Бөлменің белсенді броні бар", "en": "This room has an active booking"},
  unauthorized: {"ru": "Требуется действительная авторизация", "kk": "Жүйеге кіру деректерін тексеріңіз", "en": "Valid sign-in credentials are required"},
  emailTaken: {"ru": "Этот адрес уже зарегистрирован", "kk": "Бұл мекенжай тіркелген", "en": "This address is already registered"},
  coordinatorOnly: {"ru": "Требуются права координатора", "kk": "Үйлестіруші құқығы қажет", "en": "Coordinator access is required"},
  wrongSize: {"ru": "Число участников не подходит для этого помещения", "kk": "Қатысушылар саны бұл бөлмеге сәйкес келмейді", "en": "The group size is outside this room’s limits"},
  futureSlot: {"ru": "Выберите будущий слот из расписания", "kk": "Кестеден алдағы уақытты таңдаңыз", "en": "Choose a future time from the schedule"},
  slotTaken: {"ru": "Этот слот уже занят", "kk": "Бұл уақыт бос емес", "en": "This time is already booked"},
  bookingMissing: {"ru": "Бронирование не найдено", "kk": "Бронь табылмады", "en": "Booking not found"},
  showQr: {"ru": "QR-код", "kk": "QR-код", "en": "QR code"},
  qrTitle: {"ru": "QR-код брони", "kk": "Броньның QR-коды", "en": "Booking QR code"},
  qrHint: {"ru": "Покажите этот код библиотекарю, когда придёте в помещение.", "kk": "Бөлмеге келгенде осы кодты кітапханашыға көрсетіңіз.", "en": "Show this code to the librarian when you arrive."},
  checkInTitle: {"ru": "Подтверждение брони", "kk": "Броньды растау", "en": "Booking check-in"},
  checkIn: {"ru": "Подтвердить приход", "kk": "Келуді растау", "en": "Confirm arrival"},
  checkInDone: {"ru": "Приход подтверждён.", "kk": "Келу расталды.", "en": "Arrival confirmed."},
  checkedIn: {"ru": "Посещение подтверждено", "kk": "Келу расталды", "en": "Checked in"},
  bookingCancelled: {"ru": "Бронь отменена", "kk": "Броньның күші жойылған", "en": "This booking was cancelled"},
  alreadyCheckedIn: {"ru": "Бронь уже подтверждена", "kk": "Бронь бұрын расталған", "en": "This booking is already checked in"},
  notToday: {"ru": "Подтвердить можно только в день брони", "kk": "Тек бронь күні растауға болады", "en": "Check-in is only possible on the booking day"},
  groupOne: {"ru": "Комната для групповых занятий №1", "kk": "Топтық жұмыс бөлмесі №1", "en": "Group study room 1"},
  groupTwo: {"ru": "Комната для групповых занятий №2", "kk": "Топтық жұмыс бөлмесі №2", "en": "Group study room 2"},
  largeHall: {"ru": "Большой конференц-зал", "kk": "Үлкен конференц-зал", "en": "Large conference hall"},
  groupCode: {"ru": "Г", "kk": "Т", "en": "G"},
  hallCode: {"ru": "К", "kk": "К", "en": "C"},
  floorLabel: {"ru": "{n} этаж", "kk": "{n}-қабат", "en": "Floor {n}"},
  people: {"ru": "участников", "kk": "қатысушы", "en": "participants"},
  required: {"ru": "Заполните это поле.", "kk": "Бұл өрісті толтырыңыз.", "en": "Fill in this field."},
  passwordLength: {"ru": "Пароль должен содержать от 8 до 128 символов.", "kk": "Құпиясөз 8–128 таңбадан тұруы керек.", "en": "Use a password between 8 and 128 characters."},
};

const languageSelect = document.getElementById("language");
const languages = ["ru", "kk", "en"];
let language = localStorage.getItem("sdu-language");
if (!languages.includes(language)) language = "ru";

function t(key) {
  return messages[key][language];
}

function floorLabel(number) {
  return t("floorLabel").replace("{n}", number);
}

function peopleLabel(value) {
  if (language === "ru" && typeof value === "number") {
    const form = new Intl.PluralRules("ru").select(value);
    return value + " " + ({one:"участник", few:"участника"}[form] || "участников");
  }
  return value + " " + t("people");
}

const roomNames = new Map(["conference", "groupOne", "groupTwo", "largeHall"]
  .map(key => [messages[key].ru, key]));

function roomName(name) {
  return roomNames.has(name) ? t(roomNames.get(name)) : name;
}

const errorMessages = new Map(["roomMissing", "roomInUse", "unauthorized", "emailTaken",
  "coordinatorOnly", "wrongSize", "futureSlot", "slotTaken", "bookingMissing", "emailDomain",
  "bookingCancelled", "alreadyCheckedIn", "notToday"]
  .map(key => [messages[key].ru, key]));

function apiMessage(detail) {
  if (Array.isArray(detail) && detail.some(issue => issue.loc?.includes("username"))) return t("emailDomain");
  if (Array.isArray(detail) && detail.some(issue => issue.loc?.includes("password"))) return t("passwordLength");
  return t(errorMessages.get(detail) || "invalid");
}

function translatePage() {
  document.documentElement.lang = language;
  languageSelect.value = language;
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-i18n-label]")) el.setAttribute("aria-label", t(el.dataset.i18nLabel));
}
