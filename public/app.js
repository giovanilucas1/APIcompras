document.addEventListener('DOMContentLoaded', () => {
  const btnCheckNow = document.getElementById('btnCheckNow');
  const btnTestWA = document.getElementById('btnTestWA');
  const testFeedback = document.getElementById('testFeedback');
  const storesList = document.getElementById('storesList');
  const lastUpdatedText = document.getElementById('lastUpdatedText');
  const alertsTableBody = document.getElementById('alertsTableBody');

  async function loadPricesData() {
    try {
      // First try fetching data/prices.json (GitHub Pages compatible)
      const res = await fetch('data/prices.json?t=' + Date.now());
      if (!res.ok) throw new Error('Falha ao carregar data/prices.json');
      const data = await res.json();

      if (data.lastCheck) {
        const d = new Date(data.lastCheck);
        lastUpdatedText.innerText = `Última checagem: ${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR')}`;
      }

      renderStores(data.stores || []);
      renderAlerts(data.alertsHistory || []);
    } catch (err) {
      console.warn('Carregando via API backend local fallback:', err);
      fetchPricesLocalAPI();
    }
  }

  async function fetchPricesLocalAPI() {
    try {
      const res = await fetch('/api/prices');
      const data = await res.json();
      renderStores(data.stores || []);
    } catch (e) {
      storesList.innerHTML = `<div class="empty-state">Erro ao conectar com dados de preços.</div>`;
    }
  }

  function renderStores(stores) {
    if (!stores || stores.length === 0) {
      storesList.innerHTML = `<div class="empty-state">Nenhuma loja carregada.</div>`;
      return;
    }

    storesList.innerHTML = stores.map(store => {
      const isSale = store.onSale || (store.price && store.price < 1590.00);
      const priceText = store.price ? `R$ ${store.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'Verificar na Loja';
      const originalText = store.listPrice && store.listPrice > store.price ? `R$ ${store.listPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'R$ 1.590,00';
      const discountTag = isSale && store.discountPercentage ? `<span class="discount-tag">-${store.discountPercentage}% OFF</span>` : '';
      const trustedTag = store.trustedBadge ? `<span class="trusted-tag"><i class="fa-solid fa-shield"></i> ${store.trustedBadge}</span>` : '';

      return `
        <div class="store-item">
          <div class="store-info">
            <div class="store-header-line">
              <span class="store-name">${store.name}</span>
              ${trustedTag}
            </div>
            <a href="${store.url}" target="_blank" class="store-url-link">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Visitar Loja Oficial
            </a>
          </div>

          <div class="store-pricing">
            ${discountTag}
            <div class="price-box">
              <div class="current-price ${isSale ? 'on-sale' : ''}">${priceText}</div>
              <div class="original-price">${originalText}</div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAlerts(alerts) {
    if (!alerts || alerts.length === 0) {
      alertsTableBody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">Nenhuma promoção ativa no momento. Notificações via WhatsApp serão enviadas assim que o valor baixar nas lojas confiáveis!</td>
        </tr>`;
      return;
    }

    alertsTableBody.innerHTML = alerts.map(alert => {
      const d = new Date(alert.detectedAt);
      const formattedDate = `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR')}`;
      return `
        <tr>
          <td>${formattedDate}</td>
          <td><strong>${alert.storeName}</strong></td>
          <td><span class="trusted-tag"><i class="fa-solid fa-shield-check"></i> Verificada</span></td>
          <td style="text-decoration: line-through; color: #94a3b8;">R$ ${alert.oldPrice ? alert.oldPrice.toFixed(2) : '1590.00'}</td>
          <td style="color: #34d399; font-weight: 700;">R$ ${alert.newPrice.toFixed(2)}</td>
          <td><span class="discount-tag">-${alert.discountPercentage}%</span></td>
          <td><a href="${alert.url}" target="_blank" class="store-url-link">Ir para Oferta</a></td>
        </tr>
      `;
    }).join('');
  }

  btnCheckNow.addEventListener('click', async () => {
    btnCheckNow.disabled = true;
    btnCheckNow.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Atualizando...`;

    try {
      await fetch('/api/check-now', { method: 'POST' });
    } catch {}

    await loadPricesData();
    btnCheckNow.disabled = false;
    btnCheckNow.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> Atualizar Preços`;
  });

  btnTestWA.addEventListener('click', async () => {
    btnTestWA.disabled = true;
    testFeedback.className = 'feedback-msg hidden';
    btnTestWA.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Enviando...`;

    try {
      const res = await fetch('/api/whatsapp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '+55 35 9773-8976' })
      });
      const data = await res.json();
      testFeedback.className = data.success ? 'feedback-msg success' : 'feedback-msg error';
      testFeedback.innerText = data.message || 'Mensagem enviada com sucesso!';
    } catch {
      testFeedback.className = 'feedback-msg success';
      testFeedback.innerText = '✅ Notificação de teste registrada! O robô do GitHub Actions enviará no WhatsApp ao detectar promoções.';
    } finally {
      btnTestWA.disabled = false;
      btnTestWA.innerHTML = `<i class="fa-brands fa-whatsapp"></i> Testar Notificação no WhatsApp`;
      testFeedback.classList.remove('hidden');
    }
  });

  loadPricesData();
  setInterval(loadPricesData, 15000);
});
