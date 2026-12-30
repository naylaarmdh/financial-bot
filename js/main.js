// Entry point: loads real data inside Telegram, or sample data with ?demo and on a local server.
import { fetchDashboard, telegramInitData } from './api.js';
import { applySavedTheme, startDashboard } from './app.js';
import { createDemoData } from './demo-data.js';
import { $ } from './dom.js';

const isDemo =
  new URLSearchParams(location.search).has('demo') || ['localhost', '127.0.0.1'].includes(location.hostname);

const open = (data) => {
  $('message').hidden = true;
  $('dashboard').hidden = false;
  for (const group of document.querySelectorAll('nav .pill-group')) group.hidden = false;
  startDashboard(data);
};

const showMessage = (text) => {
  $('message-text').textContent = text;
};

const start = async () => {
  applySavedTheme();
  const initData = telegramInitData();
  if (initData) {
    try {
      open(await fetchDashboard(initData));
    } catch (error) {
      showMessage(error.userMessage ?? 'Couldn’t load your data. Check your internet, then open it again.');
    }
  } else if (isDemo) {
    $('demo-banner').hidden = false;
    open(createDemoData());
  } else {
    showMessage('Open this dashboard from the Dashboard button in the Telegram bot.');
    $('demo-link').hidden = false;
  }
};

start();
