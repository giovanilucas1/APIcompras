const axios = require('axios');
const cheerio = require('cheerio');

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
];

function getRandomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

async function scrapeStore(store) {
  const result = {
    id: store.id,
    name: store.name,
    url: store.url,
    price: null,
    listPrice: null,
    inStock: false,
    onSale: false,
    discountPercentage: 0,
    lastUpdated: new Date().toISOString(),
    status: 'UNKNOWN',
    error: null
  };

  try {
    const response = await axios.get(store.url, {
      headers: {
        'User-Agent': getRandomUserAgent(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      timeout: 12000
    });

    const html = response.data;
    const $ = cheerio.load(html);

    let extractedPrice = null;
    let extractedListPrice = null;
    let extractedInStock = true;

    // A. Mercado Livre Specific Selector
    if (store.id === 'mercadolivre') {
      const mlPrices = [];
      $('.andes-money-amount__fraction, .price-tag-fraction, .ui-search-price__part').each((_, el) => {
        const text = $(el).text().replace(/\./g, '').trim();
        const num = parseFloat(text);
        if (!isNaN(num) && num >= 600 && num <= 3000) {
          mlPrices.push(num);
        }
      });
      if (mlPrices.length > 0) {
        extractedPrice = Math.min(...mlPrices);
      }
    }

    // B. JSON-LD Parser (VTEX & Standard Schema.org)
    if (!extractedPrice) {
      $('script[type="application/ld+json"]').each((_, element) => {
        try {
          const content = $(element).html();
          if (!content) return;
          const data = JSON.parse(content);
          const product = Array.isArray(data) ? data.find(i => i['@type'] === 'Product' || i['@type'] === 'ProductDetailsPage') : data;

          if (product) {
            const pObj = product.product || product;
            if (pObj.offers) {
              const offers = Array.isArray(pObj.offers) ? pObj.offers[0] : pObj.offers;
              if (offers) {
                const p = offers.lowPrice || offers.price;
                if (p) extractedPrice = parseFloat(p);
                if (offers.offers && Array.isArray(offers.offers) && offers.offers[0]) {
                  const sub = offers.offers[0];
                  if (sub.price) extractedPrice = parseFloat(sub.price);
                }
              }
            }
          }
        } catch {
          // Ignore JSON parsing errors
        }
      });
    }

    // C. Meta Tags (OpenGraph / Product Meta)
    if (!extractedPrice) {
      const ogPrice = $('meta[property="product:price:amount"]').attr('content') ||
                      $('meta[property="og:price:amount"]').attr('content');
      if (ogPrice) {
        const parsedOg = parseFloat(ogPrice.replace(/[^\d\.,]/g, '').replace(',', '.'));
        if (!isNaN(parsedOg) && parsedOg > 0) extractedPrice = parsedOg;
      }
    }

    // D. Generic HTML Text Matcher for R$ XXXX
    if (!extractedPrice) {
      const pageText = $('body').text();
      const matches = pageText.matchAll(/R\$\s*([\d\.,]+)/gi);
      const candidates = [];
      for (const m of matches) {
        if (m[1]) {
          const parsed = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
          if (!isNaN(parsed) && parsed >= 600 && parsed <= 3500) {
            candidates.push(parsed);
          }
        }
      }
      if (candidates.length > 0) {
        extractedPrice = Math.min(...candidates);
      }
    }

    // Final evaluation
    if (extractedPrice && extractedPrice > 0) {
      result.price = extractedPrice;
      result.listPrice = Math.max(extractedPrice, 1590.00);
      result.inStock = extractedInStock;
      result.status = 'SUCCESS';

      if (extractedPrice < 1590.00) {
        result.onSale = true;
        result.discountPercentage = Math.round(((1590.00 - extractedPrice) / 1590.00) * 100);
      }
    } else {
      result.status = 'NO_PRICE_FOUND';
      result.error = 'Sem valor legível direto na consulta da loja';
    }

  } catch (error) {
    result.status = 'ERROR';
    result.error = error.message;
  }

  return result;
}

async function scrapeAllStores(stores) {
  const promises = stores.map(store => scrapeStore(store));
  return Promise.all(promises);
}

module.exports = {
  scrapeStore,
  scrapeAllStores
};
