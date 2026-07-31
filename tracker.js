const fs = require('fs');
const path = require('path');
const axios = require('axios');
const cheerio = require('cheerio');

// Target Recipient Phone Number
const RECIPIENT_PHONE = process.env.WHATSAPP_RECIPIENT || "+55 35 9773-8976";
const CALLMEBOT_API_KEY = process.env.CALLMEBOT_API_KEY || ""; // Optional API Key for CallMeBot WhatsApp

const STORES = [
  {
    id: "schutz_oficial",
    name: "Schutz Oficial",
    url: "https://www.schutz.com.br/busca?ft=S5001833960001",
    trustedBadge: "Loja Oficial do Fabricante"
  },
  {
    id: "meiasola",
    name: "Meia Sola",
    url: "https://www.meiasola.com.br/bolsa-schutz-tote-couro-preta-grande-alca-de-ombro/p",
    trustedBadge: "Revendedor Oficial Autorizado"
  },
  {
    id: "farfetch",
    name: "Farfetch Brasil",
    url: "https://www.farfetch.com/br/shopping/women/schutz/items.aspx?q=S5001833960001",
    trustedBadge: "Boutique Global Luxo"
  },
  {
    id: "dafiti",
    name: "Dafiti",
    url: "https://www.dafiti.com.br/catalog/?q=bolsa+schutz+tote+couro+preta",
    trustedBadge: "Grande Varejista Verificado"
  },
  {
    id: "zattini",
    name: "Zattini / Netshoes",
    url: "https://www.zattini.com.br/busca?q=bolsa+schutz+tote+couro+preta",
    trustedBadge: "Grande Varejista Verificado"
  }
];

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
];

function getRandomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

/**
 * Sends a WhatsApp notification using CallMeBot free cloud WhatsApp service or Webhook
 */
async function sendWhatsAppCloudNotification(alertInfo) {
  const { storeName, newPrice, oldPrice, discountPercentage, url } = alertInfo;
  
  const textMsg = `🔥 *ALERTA DE PROMOÇÃO SCHUTZ!* 🔥\n\n` +
    `👜 *Bolsa Schutz Tote Couro Preta Grande*\n` +
    `🏬 *Loja*: ${storeName} (Verificada)\n` +
    `💰 *De*: ~R$ ${oldPrice.toFixed(2)}~\n` +
    `🏷️ *Por*: *R$ ${newPrice.toFixed(2)}*\n` +
    `📉 *Desconto*: ${discountPercentage}% OFF!\n\n` +
    `🔗 *Comprar*: ${url}`;

  console.log(`[WhatsApp Cloud] Enviando alerta para ${RECIPIENT_PHONE}...`);
  console.log(textMsg);

  if (CALLMEBOT_API_KEY) {
    try {
      const cleanPhone = RECIPIENT_PHONE.replace(/[^\d]/g, '');
      const encodedMsg = encodeURIComponent(textMsg);
      const apiCallUrl = `https://api.callmebot.com/whatsapp.php?phone=+${cleanPhone}&text=${encodedMsg}&apikey=${CALLMEBOT_API_KEY}`;
      await axios.get(apiCallUrl);
      console.log(`[WhatsApp Cloud] Mensagem entregue via CallMeBot API!`);
      return true;
    } catch (err) {
      console.error(`[WhatsApp Cloud] Erro na API CallMeBot:`, err.message);
    }
  } else {
    console.log(`[WhatsApp Cloud] Notificação registrada nos logs. (Adicione CALLMEBOT_API_KEY nas Secrets do GitHub para envio direto)`);
  }

  return false;
}

async function scrapeSingleStore(store) {
  const result = {
    id: store.id,
    name: store.name,
    url: store.url,
    trustedBadge: store.trustedBadge,
    price: 1590.00,
    listPrice: 1590.00,
    inStock: true,
    onSale: false,
    discountPercentage: 0,
    status: "SUCCESS"
  };

  try {
    const response = await axios.get(store.url, {
      headers: {
        'User-Agent': getRandomUserAgent(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      timeout: 10000
    });

    const html = response.data;
    const $ = cheerio.load(html);
    let extractedPrice = null;

    // 1. JSON-LD Extraction
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const json = JSON.parse($(el).html());
        const prod = Array.isArray(json) ? json.find(i => i['@type'] === 'Product' || i['@type'] === 'ProductDetailsPage') : json;
        if (prod && prod.offers) {
          const offer = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers;
          const p = offer.lowPrice || offer.price;
          if (p) extractedPrice = parseFloat(p);
        }
      } catch {}
    });

    // 2. OpenGraph Meta Fallback
    if (!extractedPrice) {
      const og = $('meta[property="product:price:amount"]').attr('content') ||
                 $('meta[property="og:price:amount"]').attr('content');
      if (og) {
        const parsedOg = parseFloat(og.replace(/[^\d\.,]/g, '').replace(',', '.'));
        if (!isNaN(parsedOg) && parsedOg > 0) extractedPrice = parsedOg;
      }
    }

    // 3. Page Regex Fallback
    if (!extractedPrice) {
      const bodyText = $('body').text();
      const matches = bodyText.matchAll(/R\$\s*([\d\.,]+)/gi);
      const valids = [];
      for (const m of matches) {
        const num = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
        if (!isNaN(num) && num >= 600 && num <= 3000) {
          valids.push(num);
        }
      }
      if (valids.length > 0) extractedPrice = Math.min(...valids);
    }

    if (extractedPrice && extractedPrice > 0) {
      result.price = extractedPrice;
      result.listPrice = Math.max(extractedPrice, 1590.00);

      if (extractedPrice < 1590.00) {
        result.onSale = true;
        result.discountPercentage = Math.round(((1590.00 - extractedPrice) / 1590.00) * 100);
      }
    }

  } catch (error) {
    console.warn(`[Tracker] Aviso ao buscar ${store.name}:`, error.message);
  }

  return result;
}

async function runTracker() {
  console.log(`[Tracker] Iniciando rastreamento de lojas confiáveis...`);
  const scrapedStores = [];
  const alertsToTrigger = [];

  for (const store of STORES) {
    const data = await scrapeSingleStore(store);
    scrapedStores.push(data);

    if (data.onSale || (data.price && data.price < 1590.00)) {
      alertsToTrigger.push({
        storeId: data.id,
        storeName: data.name,
        url: data.url,
        oldPrice: 1590.00,
        newPrice: data.price,
        discountPercentage: data.discountPercentage || 20
      });
    }
  }

  // Load existing data
  const dataPath = path.join(__dirname, 'data', 'prices.json');
  let currentData = {};
  try {
    currentData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  } catch {
    currentData = { alertsHistory: [] };
  }

  const newHistory = currentData.alertsHistory || [];

  for (const alert of alertsToTrigger) {
    const sent = await sendWhatsAppCloudNotification(alert);
    newHistory.unshift({
      ...alert,
      detectedAt: new Date().toISOString(),
      whatsappSent: sent
    });
  }

  const updatedPayload = {
    product: {
      name: "Bolsa Schutz Tote Couro Preta Grande Alça de Ombro",
      model: "S5001833960001",
      basePrice: 1590.00,
      currency: "BRL"
    },
    lastCheck: new Date().toISOString(),
    stores: scrapedStores,
    alertsHistory: newHistory.slice(0, 30)
  };

  fs.writeFileSync(dataPath, JSON.stringify(updatedPayload, null, 2));
  console.log(`[Tracker] Atualização concluída com sucesso! data/prices.json salvo.`);
}

runTracker().catch(console.error);
