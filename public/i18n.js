// Строки интерфейса. Ключ — смысл, а не место: одна и та же строка
// переиспользуется в шапке, шторке и подсказках.
const I18N = {
  ru: {
    'app.title': 'Photo drop',
    'title.cam': 'Photo drop',
    'title.roll': 'Принято',
    'title.phone': 'Телефон',
    'title.disk': 'На диске',

    'tab.cam': 'Снять',
    'tab.roll': 'Принято',
    'tab.phone': 'Телефон',
    'tab.disk': 'На диске',
    'nav.cam': 'Снять',
    'nav.roll': 'Принято',
    'nav.phone': 'Телефон',
    'nav.disk': 'Диск',

    'action.refresh': 'Обновить',
    'action.link': 'Ссылка для телефона',
    'action.copy': 'Скопировать',
    'action.close': 'Закрыть',
    'action.open': 'Открыть',
    'action.camOn': 'Включить камеру',
    'action.camOff': 'Выключить',
    'action.switchCam': 'Сменить',
    'action.mirror': 'Зеркало',
    'action.shoot': 'Снять кадр',
    'action.upload': 'Загрузить файл',
    'action.language': 'Сменить язык',

    'cam.off': 'Камера выключена',
    'cam.hint': 'Кадр уходит в папку за сегодня. На телефоне кнопка «Снять» открывает штатную камеру.',
    'cam.hintOn': 'Кадр уходит в папку за сегодня.',
    'cam.insecure': 'Камера живёт только на localhost или https: открой http://127.0.0.1:4000 на ноутбуке. На телефоне кнопка «Снять» вызывает штатную камеру.',
    'cam.denied': 'Камера не открылась: браузер не дал доступ. Разреши камеру в адресной строке и нажми «Включить камеру».',
    'cam.missing': 'Камера не открылась: устройства нет или оно занято другим приложением. На телефоне снимай кнопкой «Снять».',
    'cam.noFrame': 'сначала включи камеру',
    'cam.noBlob': 'кадр не собрался',
    'cam.switchFail': 'камера не переключилась',
    'cam.label': 'Камера',

    'sum.files': 'файлов',
    'sum.size': 'объём',
    'sum.last': 'последний',
    'list.today': 'сегодня',
    'list.empty': 'Пока пусто. Сними кадр или отправь фото с телефона — файлы появятся здесь и на диске.',

    'phone.head': 'Ссылка для телефона',
    'phone.help': 'Один и тот же Wi-Fi: телефон открывает ссылку, дальше — «Снять» (штатная камера) или «Из галереи». Файлы летят на этот диск, минуя облака.',
    'phone.how': 'Как это устроено',
    'phone.howText': 'Сервер слушает {lan} и пишет в {root}. Один файл — один POST, поэтому прогресс виден построчно.',
    'phone.tokenNote': 'Ссылка содержит токен доступа. Открытая один раз — запоминается в браузере телефона на год.',

    'disk.head': 'Приёмник',
    'disk.help': 'Папки по дням, файлы с меткой времени. Удаление здесь стирает с диска.',

    'job.done': 'ок',
    'job.fail': 'нет',
    'job.net': 'сеть',
    'job.queued': 'в очереди {n} файл(ов)',
    'job.accepted': 'принято {name} · {size}',
    'job.deleted': 'удалён {name}',
    'job.copied': 'скопировано',
    'job.refreshed': 'обновлено',
    'job.uploadFail': 'сбой: ',
    'job.netFail': 'сеть отвалилась посреди загрузки',
    'job.error': 'ошибка',
    'action.delete': 'Удалить с диска',
  },
  en: {
    'app.title': 'Photo drop',
    'title.cam': 'Photo drop',
    'title.roll': 'Received',
    'title.phone': 'Phone',
    'title.disk': 'On disk',

    'tab.cam': 'Capture',
    'tab.roll': 'Received',
    'tab.phone': 'Phone',
    'tab.disk': 'On disk',
    'nav.cam': 'Capture',
    'nav.roll': 'Received',
    'nav.phone': 'Phone',
    'nav.disk': 'Disk',

    'action.refresh': 'Refresh',
    'action.link': 'Phone link',
    'action.copy': 'Copy',
    'action.close': 'Close',
    'action.open': 'Open',
    'action.camOn': 'Start camera',
    'action.camOff': 'Stop',
    'action.switchCam': 'Switch',
    'action.mirror': 'Mirror',
    'action.shoot': 'Take a frame',
    'action.upload': 'Upload a file',
    'action.language': 'Switch language',

    'cam.off': 'Camera is off',
    'cam.hint': 'The frame lands in today’s folder. On a phone the Capture button opens the system camera.',
    'cam.hintOn': 'The frame lands in today’s folder.',
    'cam.insecure': 'The camera only works on localhost or https: open http://127.0.0.1:4000 on the laptop. On a phone the Capture button calls the system camera.',
    'cam.denied': 'Camera did not start: the browser denied access. Allow it in the address bar, then press Start camera.',
    'cam.missing': 'Camera did not start: no device, or another app holds it. On a phone capture with the Capture button.',
    'cam.noFrame': 'start the camera first',
    'cam.noBlob': 'frame could not be encoded',
    'cam.switchFail': 'camera did not switch',
    'cam.label': 'Camera',

    'sum.files': 'files',
    'sum.size': 'total',
    'sum.last': 'latest',
    'list.today': 'today',
    'list.empty': 'Nothing yet. Take a frame or send a photo from your phone — files appear here and on disk.',

    'phone.head': 'Phone link',
    'phone.help': 'Same Wi-Fi: the phone opens the link, then Capture (system camera) or Gallery. Files land on this disk, no cloud involved.',
    'phone.how': 'How it works',
    'phone.howText': 'The server listens on {lan} and writes to {root}. One file is one POST, so progress is per file.',
    'phone.tokenNote': 'The link carries the access token. Opened once, it is remembered in the phone browser for a year.',

    'disk.head': 'Receiver',
    'disk.help': 'Folders per day, files stamped with time. Deleting here erases them from disk.',

    'job.done': 'ok',
    'job.fail': 'no',
    'job.net': 'net',
    'job.queued': '{n} file(s) queued',
    'job.accepted': 'received {name} · {size}',
    'job.deleted': 'deleted {name}',
    'job.copied': 'copied',
    'job.refreshed': 'refreshed',
    'job.uploadFail': 'failed: ',
    'job.netFail': 'network dropped mid-upload',
    'job.error': 'error',
    'action.delete': 'Delete from disk',
  },
};

// Язык: явный выбор в localStorage, иначе — язык браузера.
function pickLang() {
  const saved = localStorage.getItem('lang');
  if (saved && I18N[saved]) return saved;
  return (navigator.language || 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

let LANG = pickLang();

function t(key, vars) {
  let s = I18N[LANG]?.[key] ?? I18N.ru[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

// Разметку переводим по data-i18n, чтобы HTML оставался читаемым.
function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  document.documentElement.lang = LANG;
}

function setLang(next) {
  LANG = I18N[next] ? next : 'ru';
  localStorage.setItem('lang', LANG);
  applyStatic();
  if (typeof onLanguageChanged === 'function') onLanguageChanged();
}
