// popup.js - 弹出窗口控制逻辑

document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const statusDiv = document.getElementById('status');
  const intervalInput = document.getElementById('interval');
  const autoRefreshCheck = document.getElementById('autoRefresh');
  const checkStockCheck = document.getElementById('checkStock');
  const checkPriceCheck = document.getElementById('checkPrice');
  const playSoundCheck = document.getElementById('playSound');
  const autoClickCheck = document.getElementById('autoClick');
  const buyBtnSelectorInput = document.getElementById('buyBtnSelector');
  const stockSelectorInput = document.getElementById('stockSelector');

  // 加载保存的设置
  chrome.storage.sync.get([
    'interval', 'autoRefresh', 'checkStock', 'checkPrice',
    'playSound', 'autoClick', 'buyBtnSelector', 'stockSelector', 'isRunning'
  ], (result) => {
    if (result.interval) intervalInput.value = result.interval;
    if (result.autoRefresh !== undefined) autoRefreshCheck.checked = result.autoRefresh;
    if (result.checkStock !== undefined) checkStockCheck.checked = result.checkStock;
    if (result.checkPrice !== undefined) checkPriceCheck.checked = result.checkPrice;
    if (result.playSound !== undefined) playSoundCheck.checked = result.playSound;
    if (result.autoClick !== undefined) autoClickCheck.checked = result.autoClick;
    if (result.buyBtnSelector) buyBtnSelectorInput.value = result.buyBtnSelector;
    if (result.stockSelector) stockSelectorInput.value = result.stockSelector;

    updateUI(result.isRunning || false);
  });

  function updateUI(isRunning) {
    if (isRunning) {
      startBtn.style.display = 'none';
      stopBtn.style.display = 'block';
      statusDiv.textContent = '监控中...';
      statusDiv.className = 'status running';
    } else {
      startBtn.style.display = 'block';
      stopBtn.style.display = 'none';
      statusDiv.textContent = '未启动';
      statusDiv.className = 'status stopped';
    }
  }

  function saveSettings(callback) {
    const settings = {
      interval: parseInt(intervalInput.value) || 5,
      autoRefresh: autoRefreshCheck.checked,
      checkStock: checkStockCheck.checked,
      checkPrice: checkPriceCheck.checked,
      playSound: playSoundCheck.checked,
      autoClick: autoClickCheck.checked,
      buyBtnSelector: buyBtnSelectorInput.value,
      stockSelector: stockSelectorInput.value
    };

    chrome.storage.sync.set(settings, callback);
  }

  startBtn.addEventListener('click', () => {
    saveSettings(() => {
      chrome.storage.sync.set({ isRunning: true }, () => {
        // 发送消息到当前标签页启动监控
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0] && tabs[0].url.includes('aliyun.com')) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'startMonitor',
              settings: {
                interval: parseInt(intervalInput.value) || 5,
                autoRefresh: autoRefreshCheck.checked,
                checkStock: checkStockCheck.checked,
                checkPrice: checkPriceCheck.checked,
                playSound: playSoundCheck.checked,
                autoClick: autoClickCheck.checked,
                buyBtnSelector: buyBtnSelectorInput.value,
                stockSelector: stockSelectorInput.value
              }
            });
          }
        });
        updateUI(true);
      });
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.sync.set({ isRunning: false }, () => {
      // 发送消息停止监控
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { action: 'stopMonitor' });
        }
      });
      updateUI(false);
    });
  });

  // 实时保存设置
  [intervalInput, autoRefreshCheck, checkStockCheck, checkPriceCheck,
   playSoundCheck, autoClickCheck, buyBtnSelectorInput, stockSelectorInput].forEach(el => {
    el.addEventListener('change', saveSettings);
  });
});