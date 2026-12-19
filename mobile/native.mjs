import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Browser } from '@capacitor/browser';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';
import { createStorage } from './storage.mjs';
import { planReminders, replaceReminders } from './reminders.mjs';

const native = Capacitor.isNativePlatform();
const settingsKey = 'paper-season-reminders';
let storage, settings = { enabled: false, days: 1 }, lang = document.documentElement.lang;
let timer, lastSignature, chain = Promise.resolve(), panel;
const bi = (ko, en) => lang === 'ko' ? ko : en;
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
function savedIds() {
  try { const saved = JSON.parse(storage.get('paper-season-stars', '[]')); return Array.isArray(saved) ? saved : []; }
  catch { return []; }
}
function message(text, error = false) {
  const status = panel?.querySelector('.mobile-status');
  if (status) { status.textContent = text; status.classList.toggle('mobile-error', error); }
}
function enqueue(task) {
  chain = chain.then(task).catch(() => message(bi('변경사항을 저장하지 못했습니다. 다시 시도해 주세요.', 'Could not save changes. Please try again.'), true));
  return chain;
}
function plans() {
  const venues = window.CONFERENCES.map(v => ({ ...v,
    reminderEvents: window.PaperSchedule.entries(v).filter(r => r.at && r.publication?.state === 'published' && !r.conflicting_dates?.length && r.publication?.audience !== 'committee')
      .map(r => ({ id: r.id, at: r.at, label: lang === 'ko' ? window.STAGES.find(s => s.id === r.id)?.label || r.id : window.PAPER_STAGE_EN[r.id] || r.id }))
  }));
  return planReminders(venues, savedIds(), { days: settings.days, lang });
}
async function reconcile(force = false) {
  if (!native || !settings.enabled) return;
  const planned = plans();
  const signature = JSON.stringify(planned);
  if (!force && signature === lastSignature) return;
  const permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') {
    message(bi('휴대폰 설정에서 Paper Season의 알림을 허용해 주세요.', 'Allow Paper Season notifications in your phone settings.'), true);
    return;
  }
  await replaceReminders(LocalNotifications, planned);
  lastSignature = signature;
  message(planned.length ? bi(`가까운 일정 ${planned.length}개의 알림을 예약했습니다.`, `${planned.length} upcoming reminders scheduled.`)
    : bi('예약할 일정이 없습니다. 시각이 공개된 관심 학회를 추가해 주세요.', 'No reminders to schedule. Save a venue with a published time.'));
}
function drawPanel() {
  if (!panel) {
    panel = document.createElement('details');
    panel.className = 'mobile-settings'; panel.id = 'app-settings';
    document.querySelector('#research').after(panel);
    panel.addEventListener('click', e => {
      const button = e.target.closest('[data-reminder-toggle]');
      if (!button) return;
      button.disabled = true;
      enqueue(async () => {
        try {
          if (settings.enabled) {
            await replaceReminders(LocalNotifications, []);
            settings.enabled = false;
            message(bi('예약된 알림을 모두 껐습니다.', 'Scheduled reminders turned off.'));
          } else {
            const permission = await LocalNotifications.requestPermissions();
            if (permission.display !== 'granted') {
              message(bi('알림 권한이 필요합니다. 휴대폰 설정에서 허용한 뒤 다시 눌러 주세요.', 'Allow notifications in your phone settings, then try again.'), true);
              return;
            }
            await replaceReminders(LocalNotifications, plans());
            settings.enabled = true;
            lastSignature = undefined;
          }
          storage.set(settingsKey, JSON.stringify(settings));
          await storage.flush();
          button.textContent = settings.enabled ? bi('알림 끄기', 'Turn off reminders') : bi('마감 알림 켜기', 'Enable reminders');
          await reconcile(true);
        } finally { button.disabled = !native; }
      });
    });
    panel.addEventListener('change', e => {
      if (e.target.id !== 'reminder-days') return;
      const days = Number(e.target.value);
      enqueue(async () => {
        settings.days = days;
        storage.set(settingsKey, JSON.stringify(settings));
        await storage.flush();
        await reconcile(true);
      });
    });
  }
  const open = panel.open;
  panel.innerHTML = `<summary>${bi('앱 설정 · 마감 알림', 'App settings · Reminders')}</summary>
    <p>${bi('관심 학회의 시각이 공개된 일정을 미리 알려드려요. 날짜만 공개된 일정은 알림에서 제외합니다.', 'Get reminders for saved venues with published clock times. Date-only events are excluded.')}</p>
    <div class="mobile-options"><label for="reminder-days">${bi('알림 시점', 'Remind me')}<select id="reminder-days">${[1,3,7].map(d => `<option value="${d}" ${d === settings.days ? 'selected' : ''}>${bi(`${d}일 전`, `${d} days before`)}</option>`).join('')}</select></label>
    <button type="button" data-reminder-toggle ${native ? '' : 'disabled'}>${settings.enabled ? bi('알림 끄기', 'Turn off reminders') : bi('마감 알림 켜기', 'Enable reminders')}</button></div>
    <p class="mobile-status" role="status" aria-live="polite">${native ? bi('알림은 직접 켰을 때만 예약합니다.', 'Reminders are scheduled only after you enable them.') : bi('웹 미리보기입니다. 알림과 휴대폰 공유는 설치된 앱에서 사용할 수 있어요.', 'Web preview. Notifications and phone sharing are available in the installed app.')}</p>
    <p>${bi('가까운 알림 최대 60개를 예약합니다. 앱을 열면 예약을 갱신합니다. 휴대폰의 절전·집중 모드에 따라 알림이 늦어질 수 있어요.', 'Up to 60 upcoming reminders are scheduled and refreshed when you open the app. Battery saving and focus settings may delay delivery.')}</p>
    <p>${bi('일정은 이 앱 버전에 포함된 자료입니다. 최신 일정은 웹사이트와 공식 출처에서 확인하세요. 관심 학회는 이 기기에 저장되며 웹과 자동 동기화되지 않아요.', 'Schedules are bundled with this app version. Check the website and official sources for updates. Saved venues stay on this device and do not sync with the website.')} <a href="https://openprojectarchive.github.io/PaperSeason/">${bi('최신 웹 일정 보기', 'View current web schedules')}</a></p>`;
  panel.open = open;
}
function loadScript(src) {
  return new Promise((resolve,reject) => {
    const script = document.createElement('script'); script.src = src;
    script.onload = resolve; script.onerror = reject; document.head.append(script);
  });
}
async function start() {
  storage = native ? await createStorage(Preferences, localStorage, ['paper-season-stars', 'paper-season-language', settingsKey]) : {
    get: (k,f) => localStorage.getItem(k) ?? f, getItem: k => localStorage.getItem(k),
    set: (k,v) => localStorage.setItem(k,v), flush: async () => {}
  };
  window.PaperSeasonStorage = storage;
  try {
    const value = JSON.parse(storage.get(settingsKey, '{}'));
    settings = { enabled: value.enabled === true, days: [1,3,7].includes(value.days) ? value.days : 1 };
  } catch { /* Keep conservative defaults for invalid settings. */ }
  if (native) {
    window.PaperSeasonNative = {
      async shareCalendar(text, filename) {
        const { uri } = await Filesystem.writeFile({ path: `${filename.replace(/[^a-z0-9_-]/gi, '_')}.ics`, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
        await Share.share({ title: 'Paper Season', files: [uri] });
      }
    };
    document.addEventListener('click', e => {
      const link = e.target.closest('a[href]');
      if (link && /^https?:/.test(link.href) && new URL(link.href).origin !== location.origin) {
        e.preventDefault();
        Browser.open({ url: link.href }).catch(() => message(bi('링크를 열지 못했습니다. 다시 시도해 주세요.', 'Could not open the link. Please try again.'), true));
      }
    });
    await App.addListener('appStateChange', ({ isActive }) => { if (isActive) enqueue(() => reconcile(true)); });
    if (Capacitor.getPlatform() === 'android') await App.addListener('backButton', ({ canGoBack }) => {
      const dialog = document.querySelector('dialog[open]');
      if (dialog) dialog.close(); else if (canGoBack) history.back(); else App.minimizeApp();
    });
    await LocalNotifications.addListener('localNotificationActionPerformed', () => { location.hash = '#research'; });
  }
  document.addEventListener('paper-season:calendar-error', () => message(bi('캘린더 공유를 완료하지 못했습니다. 다시 시도해 주세요.', 'Calendar sharing did not complete. Please try again.'), true));
  document.addEventListener('paper-season:render', event => {
    const changed = lang !== event.detail.lang;
    lang = event.detail.lang;
    if (panel && changed) drawPanel();
    clearTimeout(timer);
    timer = setTimeout(() => enqueue(async () => { await storage.flush(); await reconcile(); }), 300);
  });
  await loadScript('app.js');
  await loadScript('personal.js');
  drawPanel();
  await enqueue(() => reconcile(true));
}
start().catch(() => {
  const error = document.createElement('p');
  error.setAttribute('role', 'alert'); error.style.cssText = 'margin:24px;padding:20px;color:#a33b2c';
  error.innerHTML = `${esc(bi('앱을 열지 못했습니다. 앱을 닫고 다시 실행해 주세요. 저장된 데이터는 삭제하지 않았습니다.', 'Could not open the app. Close it and try again. Your saved data has not been deleted.'))}`;
  document.body.prepend(error);
});
