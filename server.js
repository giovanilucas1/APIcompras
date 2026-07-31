const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const whatsappService = require('./services/whatsappService');
const monitorService = require('./services/monitorService');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 1. API Overview & Status
app.get('/api/status', (req, res) => {
  const waStatus = whatsappService.getStatus();
  const history = monitorService.getHistory();
  const lastCheck = history.length > 0 ? history[0] : null;

  res.json({
    appName: "API Compras & Alertas WhatsApp",
    product: config.product,
    notifications: config.notifications,
    whatsapp: {
      status: waStatus.status,
      connected: waStatus.status === 'CONNECTED',
      recipientNumber: waStatus.recipientNumber,
      senderNumber: waStatus.senderNumber,
      connectionInfo: waStatus.connectionInfo,
      lastError: waStatus.lastError
    },
    monitor: {
      isChecking: monitorService.isChecking,
      lastCheckTime: monitorService.lastCheckTime || (lastCheck ? lastCheck.timestamp : null),
      storesCount: config.stores.length
    }
  });
});

// 2. WhatsApp QR Code Data
app.get('/api/whatsapp/qr', (req, res) => {
  const waStatus = whatsappService.getStatus();
  res.json({
    status: waStatus.status,
    qrCodeDataUrl: waStatus.qrCodeDataUrl,
    connectionInfo: waStatus.connectionInfo
  });
});

// 3. Trigger WhatsApp Test Message
app.post('/api/whatsapp/test', async (req, res) => {
  const { phone } = req.body;
  const target = phone || config.notifications.recipientNumber;

  try {
    const result = await whatsappService.sendTestMessage(target);
    res.json({
      success: true,
      message: `Mensagem de teste enviada com sucesso para ${target}!`,
      details: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// 4. Trigger Manual Price Check Across All Stores
app.post('/api/check-now', async (req, res) => {
  try {
    const result = await monitorService.checkNow();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: error.message
    });
  }
});

// 5. Get Latest Prices
app.get('/api/prices', (req, res) => {
  const history = monitorService.getHistory();
  const latest = history.length > 0 ? history[0] : { stores: [] };
  res.json({
    timestamp: latest.timestamp,
    stores: latest.stores || []
  });
});

// 6. Get Check History Timeline
app.get('/api/history', (req, res) => {
  const history = monitorService.getHistory();
  res.json(history);
});

// 7. Get Alert Logs
app.get('/api/alerts', (req, res) => {
  const alerts = monitorService.getAlerts();
  res.json(alerts);
});

// 8. Update Configuration Settings
app.post('/api/config', (req, res) => {
  const { recipientNumber, alertOnPriceBelow } = req.body;
  if (recipientNumber) {
    config.notifications.recipientNumber = recipientNumber;
  }
  if (alertOnPriceBelow && !isNaN(parseFloat(alertOnPriceBelow))) {
    config.notifications.alertOnPriceBelow = parseFloat(alertOnPriceBelow);
  }

  res.json({
    success: true,
    message: 'Configurações atualizadas com sucesso!',
    notifications: config.notifications
  });
});

// Initialize Background Workers
app.listen(config.port, () => {
  console.log(`====================================================`);
  console.log(`🚀 API Compras rodando na porta ${config.port}`);
  console.log(`🔗 Dashboard Web: http://localhost:${config.port}`);
  console.log(`====================================================`);

  // Start WhatsApp Client
  whatsappService.initialize();

  // Start Scheduled Price Checker
  monitorService.startScheduler();
});
