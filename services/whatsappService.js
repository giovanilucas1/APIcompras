const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const config = require('../config');

const fs = require('fs');

function findSystemChromePath() {
  const possiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

class WhatsAppService {
  constructor() {
    this.client = null;
    this.qrCodeDataUrl = null;
    this.qrRaw = null;
    this.status = 'DISCONNECTED'; // DISCONNECTED, INITIALIZING, QR_READY, CONNECTED, ERROR
    this.connectionInfo = null;
    this.lastError = null;
  }

  async initialize() {
    if (this.client) return;

    this.status = 'INITIALIZING';
    console.log('[WhatsAppService] Inicializando cliente WhatsApp...');

    try {
      const puppeteerOptions = {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      };

      const localChrome = findSystemChromePath();
      if (localChrome) {
        console.log(`[WhatsAppService] Usando navegador local encontrado: ${localChrome}`);
        puppeteerOptions.executablePath = localChrome;
      }

      this.client = new Client({
        authStrategy: new LocalAuth({
          clientId: 'apicompras-session'
        }),
        puppeteer: puppeteerOptions
      });

      this.client.on('qr', async (qr) => {
        console.log('[WhatsAppService] Novo QR Code gerado. Escaneie no WhatsApp para conectar.');
        this.status = 'QR_READY';
        this.qrRaw = qr;
        try {
          this.qrCodeDataUrl = await QRCode.toDataURL(qr);
        } catch (err) {
          console.error('[WhatsAppService] Erro ao converter QR Code para DataURL:', err);
        }
      });

      this.client.on('ready', () => {
        console.log('[WhatsAppService] Cliente WhatsApp CONECTADO com sucesso!');
        this.status = 'CONNECTED';
        this.qrCodeDataUrl = null;
        this.qrRaw = null;
        this.connectionInfo = {
          connectedAt: new Date().toISOString(),
          pushname: this.client.info ? this.client.info.pushname : 'Desconhecido',
          wid: this.client.info ? this.client.info.wid._serialized : config.notifications.senderNumber
        };
      });

      this.client.on('authenticated', () => {
        console.log('[WhatsAppService] Autenticado com sucesso.');
      });

      this.client.on('auth_failure', (msg) => {
        console.error('[WhatsAppService] Falha na autenticação WhatsApp:', msg);
        this.status = 'ERROR';
        this.lastError = `Falha na autenticação: ${msg}`;
      });

      this.client.on('disconnected', (reason) => {
        console.warn('[WhatsAppService] Cliente WhatsApp Desconectado:', reason);
        this.status = 'DISCONNECTED';
        this.connectionInfo = null;
        this.qrCodeDataUrl = null;
      });

      await this.client.initialize();
    } catch (error) {
      console.error('[WhatsAppService] Erro ao iniciar cliente WhatsApp:', error.message);
      this.status = 'ERROR';
      this.lastError = error.message;
    }
  }

  getStatus() {
    return {
      status: this.status,
      qrCodeDataUrl: this.qrCodeDataUrl,
      connectionInfo: this.connectionInfo,
      lastError: this.lastError,
      recipientNumber: config.notifications.recipientNumber,
      senderNumber: config.notifications.senderNumber
    };
  }

  /**
   * Helper to format phone numbers to WhatsApp ID (ex: 553597738976@c.us)
   */
  formatPhoneToJid(phone) {
    let clean = phone.replace(/[^\d]/g, '');
    if (!clean.endsWith('@c.us')) {
      clean = `${clean}@c.us`;
    }
    return clean;
  }

  /**
   * Sends a price alert notification message via WhatsApp
   */
  async sendPriceAlert(alertData) {
    if (this.status !== 'CONNECTED') {
      console.warn('[WhatsAppService] Não foi possível enviar mensagem: WhatsApp não está CONECTADO.');
      return { success: false, reason: 'WhatsApp não está conectado' };
    }

    const { storeName, storeUrl, oldPrice, newPrice, discountPercentage, productName } = alertData;
    const recipientJid = this.formatPhoneToJid(config.notifications.recipientNumber);

    const messageText = `🔥 *ALERTA DE PROMOÇÃO - BOLSA SCHUTZ!* 🔥\n\n` +
      `📦 *Produto*: ${productName || config.product.name}\n` +
      `🏬 *Loja*: ${storeName}\n` +
      `💰 *De*: ~R$ ${oldPrice ? oldPrice.toFixed(2) : '1590.00'}~\n` +
      `🏷️ *Por*: *R$ ${newPrice.toFixed(2)}*\n` +
      `📉 *Desconto*: ${discountPercentage}% OFF!\n\n` +
      `🔗 *Comprar agora*: ${storeUrl}\n\n` +
      `⚡ _Alerta enviado automaticamente via API Compras_`;

    try {
      console.log(`[WhatsAppService] Enviando alerta para ${recipientJid}...`);
      await this.client.sendMessage(recipientJid, messageText);
      console.log(`[WhatsAppService] Mensagem de alerta enviada com sucesso!`);
      return { success: true, recipient: recipientJid, sentAt: new Date().toISOString() };
    } catch (error) {
      console.error(`[WhatsAppService] Erro ao enviar mensagem WhatsApp:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Sends a test message to recipient
   */
  async sendTestMessage(targetPhone) {
    if (this.status !== 'CONNECTED') {
      throw new Error('WhatsApp não está conectado. Por favor, escaneie o QR Code primeiro.');
    }

    const phone = targetPhone || config.notifications.recipientNumber;
    const recipientJid = this.formatPhoneToJid(phone);

    const testText = `✅ *TESTE DA API DE COMPRAS & ALERTAS*\n\n` +
      `Olá! O seu sistema de monitoramento de ofertas da *Bolsa Schutz Tote Couro Preta* está ativo e configurado!\n\n` +
      `📱 *Emissor*: ${config.notifications.senderNumber}\n` +
      `🎯 *Destino*: ${phone}\n` +
      `🔔 Você receberá uma notificação aqui sempre que a bolsa entrar em promoção nas grandes lojas.\n\n` +
      `⏱️ _Status: 100% Operacional_`;

    await this.client.sendMessage(recipientJid, testText);
    return { success: true, recipient: recipientJid };
  }
}

// Singleton instance
const whatsappService = new WhatsAppService();

module.exports = whatsappService;
