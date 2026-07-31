const path = require('path');

module.exports = {
  port: process.env.PORT || 3005,
  product: {
    name: "Bolsa Schutz Tote Couro Preta Grande Alça de Ombro",
    model: "S5001833960001",
    gtin: "7900450893722",
    basePrice: 1590.00,
    currency: "BRL"
  },
  notifications: {
    // Target recipient phone number (WhatsApp)
    recipientNumber: "+55 35 9773-8976", // Formatted in code as 553597738976@c.us or 5535997738976@c.us
    // Sender phone number for reference
    senderNumber: "+55 35 99953-5293",
    // Trigger alert if price is below base price or discount threshold
    alertOnPriceBelow: 1590.00
  },
  cronSchedule: "0 */1 * * *", // Check every 1 hour by default (can be triggered manually anytime)
  stores: [
    {
      id: "meiasola",
      name: "Meia Sola",
      url: "https://www.meiasola.com.br/bolsa-schutz-tote-couro-preta-grande-alca-de-ombro/p",
      type: "vtex"
    },
    {
      id: "schutz_oficial",
      name: "Schutz Oficial",
      url: "https://www.schutz.com.br/busca?ft=S5001833960001",
      type: "vtex"
    },
    {
      id: "farfetch",
      name: "Farfetch Brasil",
      url: "https://www.farfetch.com/br/shopping/women/schutz/items.aspx?q=S5001833960001",
      type: "generic"
    },
    {
      id: "dafiti",
      name: "Dafiti",
      url: "https://www.dafiti.com.br/catalog/?q=bolsa+schutz+tote+couro+preta",
      type: "generic"
    },
    {
      id: "mercadolivre",
      name: "Mercado Livre",
      url: "https://lista.mercadolivre.com.br/bolsa-schutz-tote-couro-preta-grande",
      type: "mercadolivre"
    }
  ],
  dataPath: path.join(__dirname, 'data')
};
