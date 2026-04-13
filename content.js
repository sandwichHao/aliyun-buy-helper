// content.js - 内容脚本,注入到阿里云页面

(function() {
  'use strict';

  let monitorInterval = null;
  let settings = {};
  let lastPrice = null;
  let lastStockStatus = null;

  // 常见的购买按钮选择器模式
  const BUY_BUTTON_PATTERNS = [
    '.buy-btn',
    '#buy-btn',
    '.purchase-btn',
    '#purchase-btn',
    'button[class*="buy"]',
    'button[class*="purchase"]',
    'a[class*="buy"]',
    '.btn-buy',
    '#submitOrder',
    '[data-action="buy"]',
    '.order-submit',
    '#order-submit'
  ];

  // 常见的库存/售罄提示选择器
  const STOCK_PATTERNS = [
    '.stock-status',
    '.out-of-stock',
    '.sold-out',
    '.no-stock',
    '[class*="sold-out"]',
    '[class*="out-of-stock"]',
    '.inventory',
    '#stock'
  ];

  // 售罄关键词
  const SOLD_OUT_KEYWORDS = ['售罄', '已售完', '无货', '暂时缺货', '抢光', 'sold out', 'out of stock'];

  // 初始化
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startMonitor') {
      settings = message.settings;
      startMonitoring();
      sendResponse({ success: true });
    } else if (message.action === 'stopMonitor') {
      stopMonitoring();
      sendResponse({ success: true });
    }
    return true;
  });

  function startMonitoring() {
    if (monitorInterval) {
      clearInterval(monitorInterval);
    }

    console.log('[抢购助手] 开始监控...');

    // 立即检查一次
    checkStatus();

    // 设置定时检查
    const intervalMs = (settings.interval || 5) * 1000;
    monitorInterval = setInterval(checkStatus, intervalMs);

    // 显示页面提示
    showPageNotification('监控已启动', `每 ${settings.interval} 秒检查一次`);
  }

  function stopMonitoring() {
    if (monitorInterval) {
      clearInterval(monitorInterval);
      monitorInterval = null;
    }
    console.log('[抢购助手] 停止监控');
    showPageNotification('监控已停止', '');
  }

  function checkStatus() {
    console.log('[抢购助手] 检查状态...');

    // 检查库存状态
    if (settings.checkStock) {
      checkStock();
    }

    // 检查价格
    if (settings.checkPrice) {
      checkPrice();
    }

    // 如果启用自动刷新且还没到货，刷新页面
    if (settings.autoRefresh && !isInStock()) {
      // 注意: 自动刷新会中断当前操作，谨慎使用
      // 这里改为定时器在background处理
    }
  }

  function checkStock() {
    const stockEl = findStockElement();
    const buyBtn = findBuyButton();

    let currentStatus = 'unknown';
    let canBuy = false;

    if (stockEl) {
      const text = stockEl.textContent.toLowerCase();
      const hasSoldOutKeyword = SOLD_OUT_KEYWORDS.some(kw => text.includes(kw.toLowerCase()));
      currentStatus = hasSoldOutKeyword ? 'sold_out' : 'in_stock';
      canBuy = !hasSoldOutKeyword;
    } else if (buyBtn) {
      // 如果没有找到库存元素，通过按钮状态判断
      canBuy = !buyBtn.disabled && !buyBtn.classList.contains('disabled');
      currentStatus = canBuy ? 'in_stock' : 'sold_out';
    } else {
      // 都没找到，检查页面文本
      const pageText = document.body.textContent.toLowerCase();
      const hasSoldOutKeyword = SOLD_OUT_KEYWORDS.some(kw => pageText.includes(kw.toLowerCase()));
      currentStatus = hasSoldOutKeyword ? 'sold_out' : 'unknown';
      canBuy = !hasSoldOutKeyword;
    }

    // 状态变化时处理
    if (currentStatus !== lastStockStatus) {
      lastStockStatus = currentStatus;

      if (canBuy) {
        onStockAvailable(buyBtn);
      }
    }

    console.log(`[抢购助手] 库存状态: ${currentStatus}, 可购买: ${canBuy}`);
  }

  function checkPrice() {
    const priceEl = document.querySelector('.price, .product-price, [class*="price"]');
    if (priceEl) {
      const priceText = priceEl.textContent;
      if (lastPrice && priceText !== lastPrice) {
        onPriceChange(lastPrice, priceText);
      }
      lastPrice = priceText;
    }
  }

  function findStockElement() {
    // 先尝试用户自定义的选择器
    if (settings.stockSelector) {
      const el = document.querySelector(settings.stockSelector);
      if (el) return el;
    }

    // 然后尝试常见模式
    for (const pattern of STOCK_PATTERNS) {
      const el = document.querySelector(pattern);
      if (el) return el;
    }

    return null;
  }

  function findBuyButton() {
    // 先尝试用户自定义的选择器
    if (settings.buyBtnSelector) {
      const btn = document.querySelector(settings.buyBtnSelector);
      if (btn) return btn;
    }

    // 然后尝试常见模式
    for (const pattern of BUY_BUTTON_PATTERNS) {
      const btn = document.querySelector(pattern);
      if (btn) return btn;
    }

    return null;
  }

  function isInStock() {
    const stockEl = findStockElement();
    const buyBtn = findBuyButton();

    if (stockEl) {
      const text = stockEl.textContent.toLowerCase();
      return !SOLD_OUT_KEYWORDS.some(kw => text.includes(kw.toLowerCase()));
    }

    if (buyBtn) {
      return !buyBtn.disabled && !buyBtn.classList.contains('disabled');
    }

    return false;
  }

  function onStockAvailable(buyBtn) {
    console.log('[抢购助手] 有货了!');

    // 发送通知
    chrome.runtime.sendMessage({
      action: 'notify',
      title: '🎉 有货了!',
      body: '商品已可购买，快去抢购吧!'
    });

    // 播放声音
    if (settings.playSound) {
      playAlertSound();
    }

    // 自动点击
    if (settings.autoClick && buyBtn) {
      showPageNotification('正在自动点击购买按钮...', '');
      setTimeout(() => {
        buyBtn.click();
      }, 500);
    }

    // 高亮页面
    highlightPage();
  }

  function onPriceChange(oldPrice, newPrice) {
    chrome.runtime.sendMessage({
      action: 'notify',
      title: '💰 价格变动!',
      body: `价格从 ${oldPrice} 变为 ${newPrice}`
    });
  }

  function playAlertSound() {
    // 使用Web Audio API播放提示音
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      gainNode.gain.value = 0.3;

      oscillator.start();
      setTimeout(() => {
        oscillator.stop();
      }, 200);

      // 播放三次
      setTimeout(() => {
        const osc2 = audioContext.createOscillator();
        osc2.connect(gainNode);
        osc2.frequency.value = 800;
        osc2.start();
        setTimeout(() => osc2.stop(), 200);
      }, 300);

      setTimeout(() => {
        const osc3 = audioContext.createOscillator();
        osc3.connect(gainNode);
        osc3.frequency.value = 1000;
        osc3.start();
        setTimeout(() => osc3.stop(), 300);
      }, 600);

    } catch (e) {
      console.log('[抢购助手] 无法播放声音:', e);
    }
  }

  function highlightPage() {
    // 闪烁页面标题提醒用户
    const originalTitle = document.title;
    let count = 0;
    const flashInterval = setInterval(() => {
      document.title = count % 2 === 0 ? '🎉 有货了! 快抢购!' : originalTitle;
      count++;
      if (count > 20) {
        clearInterval(flashInterval);
        document.title = originalTitle;
      }
    }, 500);
  }

  function showPageNotification(title, body) {
    // 在页面右上角显示通知
    let notification = document.getElementById('aliyun-helper-notification');
    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'aliyun-helper-notification';
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 999999;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        max-width: 300px;
        animation: slideIn 0.3s ease;
      `;
      document.body.appendChild(notification);

      // 添加动画样式
      const style = document.createElement('style');
      style.textContent = `
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `;
      document.head.appendChild(style);
    }

    notification.innerHTML = `
      <div style="font-weight: 600; font-size: 14px; margin-bottom: 4px;">${title}</div>
      ${body ? `<div style="font-size: 12px; opacity: 0.9;">${body}</div>` : ''}
    `;

    // 3秒后自动消失
    setTimeout(() => {
      if (notification && notification.parentNode) {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => notification.remove(), 300);
      }
    }, 3000);
  }

  // 页面加载完成后的初始化
  console.log('[抢购助手] 已加载，请点击扩展图标启动监控');

})();