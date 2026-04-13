// background.js - 后台服务工作器

// 监听来自内容脚本的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'notify') {
    showNotification(message.title, message.body);
  }
  if (message.action === 'playSound') {
    // 可以在这里处理声音播放
    console.log('播放提示音');
  }
  sendResponse({ received: true });
  return true;
});

// 显示通知
function showNotification(title, body) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: title,
    message: body,
    priority: 2,
    requireInteraction: true
  });
}

// 监听闹钟
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'refreshPage') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url.includes('aliyun.com')) {
        chrome.tabs.reload(tabs[0].id);
      }
    });
  }
});

// 安装/更新时的初始化
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // 设置默认值
    chrome.storage.sync.set({
      interval: 5,
      autoRefresh: true,
      checkStock: true,
      checkPrice: false,
      playSound: true,
      autoClick: false,
      buyBtnSelector: '',
      stockSelector: '',
      isRunning: false
    });
  }
});