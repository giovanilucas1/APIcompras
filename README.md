# 👜 Radar de Ofertas Schutz - GitHub Pages & Alertas no WhatsApp

Sistema automático de monitoramento de preços para a **Bolsa Schutz Tote Couro Preta Grande Alça de Ombro** (Ref: `S5001833960001`), focado em **Lojas Verificadas e Confiáveis**, 100% hospedável no **GitHub Pages** com automação via **GitHub Actions**.

---

## 🛡️ Lojas Monitoradas (100% Confiáveis)
1. 🛡️ **Schutz Oficial** (`schutz.com.br`) - Fabricante Oficial
2. 🛡️ **Meia Sola** (`meiasola.com.br`) - Revendedor Oficial Autorizado Schutz
3. 🛡️ **Farfetch Brasil** (`farfetch.com/br`) - Boutique Global de Luxo
4. 🛡️ **Dafiti** (`dafiti.com.br`) - Grande Varejista de Moda
5. 🛡️ **Zattini / Netshoes** (`zattini.com.br`) - Grande Varejista de Moda

---

## 🚀 Como Publicar no GitHub Pages (Passo a Passo)

### 1. Criar o Repositório no GitHub
No seu terminal ou via Git, envie os arquivos desta pasta para o seu GitHub:
```bash
git init
git add .
git commit -m "feat: Radar de ofertas Schutz para GitHub Pages"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/APIcompras.git
git push -u origin main
```

### 2. Ativar o GitHub Pages
1. Acesse o seu repositório no GitHub: `https://github.com/SEU_USUARIO/APIcompras`
2. Vá na aba **Settings** (Configurações) > **Pages**.
3. Em **Source** (Fonte), selecione **Deploy from a branch**.
4. Em **Branch**, selecione `main` / `(root)` e clique em **Save**.
5. Em instantes, seu site estará no ar em: `https://SEU_USUARIO.github.io/APIcompras/`

### 3. Configurar Permissões do GitHub Actions
1. Vá na aba **Settings** > **Actions** > **General**.
2. Na seção **Workflow permissions**, selecione **Read and write permissions**.
3. Clique em **Save**.

---

## 📱 Notificações no WhatsApp

O robô (`tracker.js`) roda automaticamente no GitHub Actions a cada **30 minutos**.

Quando o valor da bolsa for **menor que R$ 1.590,00**, ele envia uma mensagem formatada via WhatsApp para o número:
**`+55 35 9773-8976`**

*(Opcional)* Para configurar o envio gratuito direto pelo serviço **CallMeBot**:
1. No WhatsApp do número destino, envie a mensagem `I allow callmebot to send me messages` para o número `+34 644 51 91 80`.
2. Você receberá uma chave API gratuita.
3. No GitHub, vá em **Settings** > **Secrets and variables** > **Actions** > **New repository secret**.
4. Nome: `CALLMEBOT_API_KEY`, Valor: `SUA_CHAVE_RECEBIDA`.

---

## 🛠️ Execução Local (Opcional)

Caso queira rodar localmente no seu computador com a API em Node.js:
```bash
npm install
npm start
```
Acesse no navegador: `http://localhost:3005`
