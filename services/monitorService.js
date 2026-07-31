const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const config = require('../config');
const { scrapeAllStores } = require('../scrapers/storeScraper');
const whatsappService = require('./whatsappService');

class MonitorService {
  constructor() {
    this.historyFile = path.join(config.dataPath, 'history.json');
    this.alertsFile = path.join(config.dataPath, 'alerts.json');
    this.isChecking = false;
    this.lastCheckTime = null;
    this.cronTask = null;

    this.ensureDataDirectory();
  }

  ensureDataDirectory() {
    if (!fs.existsSync(config.dataPath)) {
      fs.mkdirSync(config.dataPath, { recursive: true });
    }
    if (!fs.existsSync(this.historyFile)) {
      fs.writeFileSync(this.historyFile, JSON.stringify([]));
    }
    if (!fs.existsSync(this.alertsFile)) {
      fs.writeFileSync(this.alertsFile, JSON.stringify([]));
    }
  }

  getHistory() {
    try {
      const data = fs.readFileSync(this.historyFile, 'utf8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  getAlerts() {
    try {
      const data = fs.readFileSync(this.alertsFile, 'utf8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  saveHistory(records) {
    const current = this.getHistory();
    const updated = [records, ...current].slice(0, 100); // Keep last 100 checks
    fs.writeFileSync(this.historyFile, JSON.stringify(updated, null, 2));
  }

  saveAlert(alert) {
    const current = this.getAlerts();
    const updated = [alert, ...current].slice(0, 50); // Keep last 50 alerts
    fs.writeFileSync(this.alertsFile, JSON.stringify(updated, null, 2));
  }

  /**
   * Main function to trigger price checks across all stores
   */
  async checkNow() {
    if (this.isChecking) {
      return { status: 'IN_PROGRESS', message: 'Verificação de preços já está em andamento.' };
    }

    this.isChecking = true;
    console.log('[MonitorService] Iniciando varredura de preços nas lojas...');

    try {
      const results = await scrapeAllStores(config.stores);
      this.lastCheckTime = new Date().toISOString();

      const checkRecord = {
        timestamp: this.lastCheckTime,
        stores: results
      };

      this.saveHistory(checkRecord);

      // Check for price promotions and alert triggers
      const activeAlertsSent = [];

      for (const item of results) {
        if (item.status === 'SUCCESS' && item.price && item.price < config.notifications.alertOnPriceBelow) {
          const discountPercentage = Math.round(((1590.00 - item.price) / 1590.00) * 100);

          console.log(`[MonitorService] 🚨 PROMOÇÃO DETECTADA na loja ${item.name}! Preço: R$ ${item.price} (De R$ 1590.00)`);

          const alertPayload = {
            storeId: item.id,
            storeName: item.name,
            storeUrl: item.url,
            productName: config.product.name,
            oldPrice: 1590.00,
            newPrice: item.price,
            discountPercentage: discountPercentage,
            detectedAt: this.lastCheckTime
          };

          // Send alert via WhatsApp
          const sendResult = await whatsappService.sendPriceAlert(alertPayload);

          const alertLog = {
            ...alertPayload,
            whatsappSent: sendResult.success,
            whatsappResponse: sendResult
          };

          this.saveAlert(alertLog);
          activeAlertsSent.push(alertLog);
        }
      }

      this.isChecking = false;
      return {
        status: 'COMPLETED',
        timestamp: this.lastCheckTime,
        results: results,
        alertsTriggered: activeAlertsSent
      };

    } catch (error) {
      this.isChecking = false;
      console.error('[MonitorService] Erro na checagem de preços:', error);
      throw error;
    }
  }

  /**
   * Starts automatic cron schedule task
   */
  startScheduler() {
    if (this.cronTask) {
      this.cronTask.stop();
    }

    console.log(`[MonitorService] Agendador automático configurado: '${config.cronSchedule}'`);
    this.cronTask = cron.schedule(config.cronSchedule, async () => {
      console.log('[MonitorService] Executando verificação periódica agendada...');
      try {
        await this.checkNow();
      } catch (err) {
        console.error('[MonitorService] Erro na verificação agendada:', err);
      }
    });

    // Run immediate check upon server start
    setTimeout(() => {
      this.checkNow().catch(e => console.error('[MonitorService] Erro no check inicial:', e));
    }, 5000);
  }
}

const monitorService = new MonitorService();

module.exports = monitorService;
