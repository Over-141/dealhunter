
/* DEALHUNTER AI - VERSION 3 GROQ */

const DealHunterBot = {
  workerURL: "https://dealhunter-api.amorbrutailssoan.workers.dev/",
  pendingAnalysis: null,
  lastAnalysis: null,
  chatHistory: [],

  init() {
    this.createInterface();
  },

  createInterface() {
    if (document.getElementById("dh-chat-button")) return;

    const button = document.createElement("button");
    button.id = "dh-chat-button";
    button.textContent = "🤖 Assistant DealHunter";
    button.style.cssText = `
      position:fixed;bottom:22px;right:22px;z-index:99998;
      background:#2563eb;color:white;border:0;border-radius:30px;
      padding:15px 20px;font-weight:bold;cursor:pointer;
      width:auto;margin:0;box-shadow:0 5px 20px #0004;
    `;

    const chat = document.createElement("div");
    const scannerButton = document.createElement("button");
    scannerButton.textContent = "🔎 Scanner les bonnes affaires";
    scannerButton.type = "button";
    scannerButton.style.cssText = `
      width:calc(100% - 20px);
      margin:10px;
      padding:12px;
      background:#16a34a;
      color:white;
      border:0;
      border-radius:10px;
      font-weight:bold;
      cursor:pointer;
    `;

    chat.id = "dh-chat-window";
    chat.style.cssText = `
      display:none;flex-direction:column;position:fixed;
      bottom:85px;right:20px;width:340px;
      max-width:calc(100vw - 40px);height:440px;max-height:65vh;
      background:#111827;border:1px solid #374151;
      border-radius:18px;z-index:99999;overflow:hidden;
      box-shadow:0 10px 35px #0006;color:white;
      font-family:Arial,sans-serif;
    `;

    chat.innerHTML = `
      <div style="background:#2563eb;padding:16px;
        display:flex;justify-content:space-between;align-items:center">
        <strong>🤖 DealHunter AI</strong>
        <button id="dh-close" style="
          background:none;border:0;color:white;font-size:22px;
          width:auto;margin:0;cursor:pointer">×</button>
      </div>

      <div id="dh-messages" style="
        flex:1;min-height:0;overflow-y:auto;padding:14px;
        box-sizing:border-box"></div>

      <form id="dh-form" style="
        position:static;flex-shrink:0;display:flex;gap:6px;
        padding:10px;background:#1f2937">
        <input id="dh-input" placeholder="Pose ta question..."
          autocomplete="off" style="
          min-width:0;width:auto;flex:1;padding:12px;border:0;
          border-radius:10px;background:#374151;color:white">
        <button type="submit" style="
          width:auto;margin:0;background:#2563eb;color:white;
          border:0;border-radius:10px;padding:10px 14px;
          cursor:pointer">➤</button>
      </form>
    `;

    chat.insertBefore(scannerButton, chat.querySelector("#dh-messages"));
    document.body.append(button, chat);

    scannerButton.onclick = () => {
      this.scanDeals();
    };

    button.onclick = () => {
      chat.style.display =
        chat.style.display === "none" ? "flex" : "none";
    };

    chat.querySelector("#dh-close").onclick = () => {
      chat.style.display = "none";
    };

    chat.querySelector("#dh-form").onsubmit = (e) => {
      e.preventDefault();

      const input = chat.querySelector("#dh-input");
      const message = input.value.trim();

      if (!message) return;

      this.addMessage(message, "user");
      input.value = "";
      this.reply(message);
    };

    this.addMessage(
      "Salut ! 👋 Je suis DealHunter AI.\n\n" +
      "Je peux analyser tes affaires, calculer tes bénéfices " +
      "et surveiller ton budget.\n\n" +
      "Envoie-moi un lien Vinted pour commencer une analyse !",
      "bot"
    );
  },

  addMessage(message, sender) {
    const messages = document.getElementById("dh-messages");
    const bubble = document.createElement("div");

    bubble.textContent = message;
    bubble.style.cssText = `
      background:${sender === "user" ? "#2563eb" : "#263449"};
      padding:12px;border-radius:12px;margin-bottom:10px;
      margin-left:${sender === "user" ? "35px" : "0"};
      margin-right:${sender === "user" ? "0" : "35px"};
      overflow-wrap:anywhere;white-space:pre-wrap;
    `;

    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
  },

  getData() {
    return window.DealHunterData || null;
  },

  isVintedLink(message) {
    try {
      const url = new URL(message.trim());
      return (
        url.protocol === "https:" &&
        (url.hostname === "vinted.fr" ||
         url.hostname.endsWith(".vinted.fr") ||
         url.hostname === "vinted.com" ||
         url.hostname.endsWith(".vinted.com"))
      );
    } catch {
      return false;
    }
  },

  async startAnalysis(url) {
    this.pendingAnalysis = {
      url,
      step: "buy",
      buy: 0,
      sell: 0,
      fees: 0,
      name: "Article Vinted"
    };

    this.addMessage("🔎 Je tente de lire ton annonce Vinted...", "bot");

    try {
      const response = await fetch(
        this.workerURL + "?url=" + encodeURIComponent(url)
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Lecture impossible");
      }

      const product = result.product;
      const analysis = this.pendingAnalysis;

      analysis.name = product.title || "Article Vinted";
      analysis.image = product.image || "";

      const priceMatch = String(product.price || "").match(/\d+(?:[.,]\d+)?/);
      const detectedPrice = priceMatch
        ? Number(priceMatch[0].replace(",", "."))
        : 0;

      if (detectedPrice > 0 && detectedPrice <= 10000) {
        analysis.buy = detectedPrice;

        this.addMessage(
          "✅ ANNONCE LUE !\n\n" +
          "📦 Article : " + analysis.name + "\n" +
          "💰 Prix d'achat : " + analysis.buy.toFixed(2) + " €\n\n" +
          "🔎 Je recherche automatiquement des annonces comparables...",
          "bot"
        );

        await this.searchComparables();
      } else {
        this.addMessage(
          "✅ J'ai trouvé l'annonce : " + analysis.name +
          "\n\nJe n'ai pas pu lire son prix. Quel est son prix d'achat ?",
          "bot"
        );
      }
    } catch (error) {
      this.addMessage(
        "⚠️ Je n'arrive pas à lire automatiquement cette annonce.\n\n" +
        "On passe en mode manuel !\n\n" +
        "Quel est le prix d'achat de l'article ?",
        "bot"
      );
    }
  },

  async scanDeals(message = "") {
    this.addMessage("🔎 Recherche de bonnes affaires fiables...", "bot");

    const data = this.getData();

    if (!data || typeof data.getBudget !== "function" || typeof data.getDeals !== "function") {
      this.addMessage("⚠️ Impossible de lire ton budget.", "bot");
      return;
    }

    const budget = Number(data.getBudget()) || 0;
    const deals = data.getDeals() || [];
    const spent = deals.reduce((sum, d) =>
      sum + Number(d.buy || 0) + Number(d.fees || 0), 0
    );
    const available = Math.max(0, budget - spent);
    const requestedPrice = message.match(/(?:moins de|max(?:imum)?|budget de|à moins de)\s*(\d+(?:[.,]\d+)?)\s*€/i);

const searchBudget = requestedPrice
  ? Math.min(available, Number(requestedPrice[1].replace(",", ".")))
  : available;

    if (available <= 0) {
      this.addMessage("😕 Tu n'as plus de budget disponible.", "bot");
      return;
    }

   const categories = [
  message.trim() || "vêtements de marque occasion Vinted"
];
    const found = [];

    try {
      for (const category of categories) {
        this.addMessage("🔍 Recherche : " + category, "bot");

        const response = await fetch(
          this.workerURL + "?search=" + encodeURIComponent(category)
        );

        const result = await response.json();

        if (!response.ok || !result.success) continue;

        (result.products || []).forEach(item => {
          const price = Number(item.price);
          const title = (item.title || "").toLowerCase();
          const url = item.url || "";

        const isClothing =
  /t-shirt|tee-shirt|polo|pull|sweat|hoodie|veste|manteau|chemise|pantalon|jean|short|jogging|gilet|cardigan|maillot/.test(title);

const hasBrand =
  /nike|adidas|ralph lauren|polo ralph lauren|lacoste|tommy hilfiger|the north face|carhartt|levi'?s|jordan|puma|champion|reebok|vans|asics|under armour|new balance/.test(title);

const isNew =
  /\b(neuf|neuve|avec etiquette|avec étiquette|jamais porte|jamais porté)\b/.test(title);

          const isBaby =
            /bébé|bebe|baby|enfant|kids|junior|pointure\s*(1[0-9]|2[0-9]|3[0-4])\b|taille\s*(1[0-9]|2[0-9])\b/.test(title);

          if (
            Number.isFinite(price) &&
            price > 0 &&
            price <= searchBudget &&
            url.includes("vinted.fr/items/") &&
           isClothing &&
hasBrand &&
!isNew &&
!isBaby
          ) {
            found.push({
              title: item.title,
              price,
              url
            });
          }
        });
      }

      const requestedCount = message.match(
  /\b(\d+)\s+(?:articles?|vêtements?|affaires?|annonces?|sweats?|polos?|vestes?|pulls?)\b/i
);

const maxResults = requestedCount
  ? Math.min(20, Number(requestedCount[1]))
  : 10;

const unique = [
  ...new Map(found.map(item => [item.url, item])).values()
].slice(0, maxResults);

      if (!unique.length) {
        this.addMessage(
          "😕 Aucune annonce fiable trouvée sous " +
          available.toFixed(2) + " €.",
          "bot"
        );
        return;
      }

      this.addMessage(
        "🔎 " + unique.length +
        " annonces trouvées. Je vérifie les prix comparables...",
        "bot"
      );

      const opportunities = [];

      for (const item of unique) {
        try {
          const response = await fetch(
            this.workerURL + "?search=" + encodeURIComponent(item.title)
          );

          const result = await response.json();

          if (!response.ok || !result.success) continue;
const brand = item.title.toLowerCase().match(
  /\b(nike|adidas|puma|reebok|converse|new balance|asics|vans|jordan|under armour|ralph lauren|lacoste|tommy hilfiger|the north face|carhartt|levi'?s|champion)\b/
);

          const prices = (result.products || [])
            .filter(p => {
              const title = (p.title || "").toLowerCase();
              const price = Number(p.price);

              return (
                p.url &&
                p.url.includes("vinted.fr/items/") &&
                p.url !== item.url &&
                Number.isFinite(price) &&
                price > 0 &&
              (!brand || title.includes(brand[0]))
              );
            })
            .map(p => Number(p.price))
            .sort((a, b) => a - b);

          const sorted = [...new Set(prices)];

        if (sorted.length < 5) continue;

          const middle = Math.floor(sorted.length / 2);
          const resale = sorted.length % 2
            ? sorted[middle]
            : (sorted[middle - 1] + sorted[middle]) / 2;

          const profit = resale - item.price;

          if (profit >= 5 && resale >= item.price * 2) {
            opportunities.push({
              ...item,
              resale,
              profit
            });
          }

        } catch (error) {
          continue;
        }
      }

      opportunities.sort((a, b) => b.profit - a.profit);

      if (!opportunities.length) {
        this.addMessage(
          "😕 Aucune opportunité avec des comparables suffisamment fiables.",
          "bot"
        );
        return;
      }

      const list = opportunities.slice(0, maxResults).map((item, index) =>
        (index + 1) + ". " + item.title +
        "\n🛒 Achat : " + item.price.toFixed(2) + " €" +
        "\n💰 Revente estimée : " + item.resale.toFixed(2) + " €" +
        "\n📈 Bénéfice brut : +" + item.profit.toFixed(2) + " €" +
        "\n🔗 " + item.url
      ).join("\n\n");

      this.addMessage(
        "🏆 OPPORTUNITÉS TROUVÉES !\n\n" +
        list +
        "\n\n⚠️ Les liens et les tailles doivent encore être vérifiés manuellement. Les estimations restent indicatives et hors frais.",
        "bot"
      );

    } catch (error) {
      this.addMessage("⚠️ Erreur : " + error.message, "bot");
    }
  },

  async searchComparables() {
    const analysis = this.pendingAnalysis;
    if (!analysis) return;

    this.addMessage("🌐 Recherche des prix comparables avec Tavily...", "bot");

    try {
      const response = await fetch(
        this.workerURL + "?search=" + encodeURIComponent(analysis.name)
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Recherche impossible");
      }

      const pricedProducts = (result.products || [])
        .filter(item =>
          Number.isFinite(Number(item.price)) &&
          Number(item.price) > 0 &&
          Number(item.price) <= 10000 &&
          item.url
        );

      const uniquePrices = [...new Set(
        pricedProducts.map(item => Number(item.price))
      )];

      if (uniquePrices.length < 3) {
        const found = uniquePrices.length
          ? "\n\nPrix trouvés : " + uniquePrices.map(p => p.toFixed(2) + " €").join(", ")
          : "";

        analysis.step = "comparables";
        this.addMessage(
          "⚠️ Tavily a trouvé " + uniquePrices.length +
          " prix exploitables. Il m'en faut au moins 3 pour une estimation correcte." +
          found +
          "\n\nEnvoie-moi 3 prix comparables séparés par des espaces (exemple : 12 15 18).",
          "bot"
        );
        return;
      }

      const sorted = [...uniquePrices].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median = sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;

      analysis.sell = Number(median.toFixed(2));
      analysis.comparablePrices = uniquePrices;

      const listingDetails = pricedProducts.slice(0, 5).map((item, index) =>
        (index + 1) + ". " + (item.title || "Annonce") +
        " : " + Number(item.price).toFixed(2) + " €\n" + item.url
      ).join("\n\n");

      analysis.step = "fees";

      this.addMessage(
        "📊 COMPARAISON AUTOMATIQUE TERMINÉE\n\n" +
        "Annonces avec prix trouvés : " + uniquePrices.length + "\n\n" +
        "🔎 Annonces comparables :\n" + listingDetails + "\n\n" +
        "Prix relevés : " + uniquePrices.map(p => p.toFixed(2) + " €").join(" / ") + "\n" +
        "Prix de revente estimé (médiane) : " + analysis.sell.toFixed(2) + " €\n\n" +
        "Combien prévois-tu de frais supplémentaires ? Écris 0 si tu n'en as pas.",
        "bot"
      );
    } catch (error) {
      analysis.step = "comparables";
      this.addMessage(
        "⚠️ La recherche automatique n'a pas abouti : " + error.message +
        "\n\nTu peux m'envoyer au moins 3 prix comparables (exemple : 12 15 18).",
        "bot"
      );
    }
  },

  handleAnalysisAnswer(message) {
    const analysis = this.pendingAnalysis;
    if (!analysis) return;

    const numbers = message.match(/\d+(?:[.,]\d+)?/g);
    const amounts = numbers
      ? numbers.map(n => Number(n.replace(",", ".")))
      : [];

    if (!amounts.length || amounts.some(n => !Number.isFinite(n) || n < 0)) {
      this.addMessage(
        "Entre des prix valides, par exemple : 12 15 18",
        "bot"
      );
      return;
    }

    if (analysis.step === "buy") {
      analysis.buy = amounts[0];
      this.addMessage(
        "💰 Prix d'achat enregistré : " + analysis.buy.toFixed(2) +
        " €\n\n🔎 Je recherche maintenant les annonces comparables...",
        "bot"
      );
      this.searchComparables();
      return;
    }

    if (analysis.step === "comparables") {
      if (amounts.length < 3) {
        this.addMessage(
          "Il me faut au moins 3 prix pour faire une comparaison fiable.",
          "bot"
        );
        return;
      }

      const sorted = [...amounts].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median = sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;

      analysis.sell = Number(median.toFixed(2));
      analysis.comparablePrices = amounts;
      analysis.step = "fees";

      this.addMessage(
        "📊 COMPARAISON TERMINÉE\n\n" +
        "Prix observés : " + amounts.join(" € / ") + " €\n" +
        "Prix de revente conseillé : " + analysis.sell.toFixed(2) + " €\n\n" +
        "Combien prévois-tu de frais supplémentaires ?\n" +
        "Écris 0 si tu n'en as pas.",
        "bot"
      );
      return;
    }

    if (analysis.step === "fees") {
      analysis.fees = amounts[0];

      const profit = analysis.sell - analysis.buy - analysis.fees;
      const margin = analysis.buy > 0
        ? profit / analysis.buy * 100
        : 0;

      this.lastAnalysis = {
        name: analysis.name || "Article Vinted",
        buy: analysis.buy,
        sell: analysis.sell,
        fees: analysis.fees,
        url: analysis.url,
        image: analysis.image || ""
      };

      this.pendingAnalysis = null;

      this.addMessage(
        "📊 RÉSULTAT DEALHUNTER\n\n" +
        "Prix d'achat : " + analysis.buy.toFixed(2) + " €\n" +
        "Revente conseillée : " + analysis.sell.toFixed(2) + " €\n" +
        "Frais : " + analysis.fees.toFixed(2) + " €\n\n" +
        "💰 Bénéfice estimé : " + profit.toFixed(2) + " €\n" +
        "📈 Rentabilité : " + margin.toFixed(1) + " %\n\n" +
        (profit > 0
          ? "🟢 Affaire potentiellement intéressante !"
          : "🔴 Attention, cette affaire pourrait être perdante.") +
        "\n\nÉcris « enregistrer » pour ajouter cette affaire.",
        "bot"
      );
    }
  },

  saveAnalysis() {
    const data = this.getData();

    if (!this.lastAnalysis) {
      this.addMessage("Tu n'as aucune analyse à enregistrer.", "bot");
      return;
    }

    if (!data || typeof data.addDeal !== "function") {
      this.addMessage(
        "Il manque une petite connexion dans index.html. " +
        "On va l'ajouter à l'étape suivante.",
        "bot"
      );
      return;
    }

    if (data.addDeal(this.lastAnalysis) === false) {
      this.addMessage("❌ Budget dépassé ! Affaire non enregistrée.", "bot");
      return;
    }

    this.addMessage(
      "✅ Affaire enregistrée ! Tu peux maintenant la retrouver dans « Mes affaires ».",
      "bot"
    );

    this.lastAnalysis = null;
  },

  async askAI(message) {
    const data = this.getData();
    let context = "";

    if (data) {
      try {
        const budget = Number(data.getBudget());
        const deals = data.getDeals() || [];
        const spent = deals.reduce(
          (sum, deal) => sum + Number(deal.buy || 0) + Number(deal.fees || 0),
          0
        );
        const potentialProfit = deals.reduce(
          (sum, deal) =>
            sum + Number(deal.sell || 0) -
            Number(deal.buy || 0) - Number(deal.fees || 0),
          0
        );

        context =
          "\n\n[CONTEXTE ACTUEL DE DEALHUNTER]\n" +
          "Budget initial : " + budget.toFixed(2) + " €\n" +
          "Dépenses : " + spent.toFixed(2) + " €\n" +
          "Budget disponible : " + (budget - spent).toFixed(2) + " €\n" +
          "Nombre d'affaires enregistrées : " + deals.length + "\n" +
          "Bénéfice potentiel cumulé : " + potentialProfit.toFixed(2) + " €\n" +
          "Affaires : " + JSON.stringify(deals.slice(0, 15));
      } catch (error) {
        context = "";
      }
    }

    this.chatHistory.push({
      role: "user",
      content: message + context
    });

    this.chatHistory = this.chatHistory.slice(-12);

    const waiting = "🤖 DealHunter réfléchit...";
    this.addMessage(waiting, "bot");

    try {
      const response = await fetch(this.workerURL + "?chat=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: this.chatHistory
        })
      });

      const result = await response.json();

      const messages = document.getElementById("dh-messages");
      if (messages && messages.lastChild &&
          messages.lastChild.textContent === waiting) {
        messages.removeChild(messages.lastChild);
      }

      if (!response.ok || !result.success || !result.answer) {
        throw new Error(result.error || "Réponse IA indisponible.");
      }

      this.chatHistory.push({
        role: "assistant",
        content: result.answer
      });
      this.chatHistory = this.chatHistory.slice(-12);

      this.addMessage(result.answer, "bot");
    } catch (error) {
      const messages = document.getElementById("dh-messages");
      if (messages && messages.lastChild &&
          messages.lastChild.textContent === waiting) {
        messages.removeChild(messages.lastChild);
      }

      this.chatHistory.pop();

      this.addMessage(
        "⚠️ Je n'arrive pas à contacter l'IA.\n\n" +
        error.message +
        "\n\nVérifie que le Worker Cloudflare est bien déployé et que le secret GROQ_API_KEY est enregistré.",
        "bot"
      );
    }
  },

   async reply(message) {
    const text = message.toLowerCase().trim();
    const data = this.getData();

    if (this.pendingAnalysis) {
      this.handleAnalysisAnswer(message);
      return;
    }

    if (text === "enregistrer" || text === "enregistre") {
      this.saveAnalysis();
      return;
    }

    if (this.isVintedLink(message)) {
      this.startAnalysis(message);
      return;
    }

    // Missions de recherche personnalisées
    if (/^(cherche|recherche|trouve|scan)\b/.test(text)) {
      this.scanDeals(message);
      return;
    }

    if (!data) {
      this.askAI(message);
      return;
    }

    const budget = Number(data.getBudget());
    const deals = data.getDeals();

    const spent = deals.reduce(
      (sum, d) => sum + Number(d.buy) + Number(d.fees), 0
    );

    const profit = deals.reduce(
      (sum, d) => sum + Number(d.sell) -
        Number(d.buy) - Number(d.fees), 0
    );

    if (text.includes("budget") || text.includes("argent")) {
      this.addMessage(
        "💰 TON BUDGET\n\n" +
        "Budget initial : " + budget.toFixed(2) + " €\n" +
        "Dépenses : " + spent.toFixed(2) + " €\n" +
        "Disponible : " + (budget - spent).toFixed(2) + " €",
        "bot"
      );
      return;
    }

    if (text.includes("meilleure") || text.includes("meilleur")) {
      if (!deals.length) {
        this.addMessage("Tu n'as pas encore ajouté d'affaire !", "bot");
        return;
      }

      const best = [...deals].sort(
        (a, b) =>
          (Number(b.sell) - Number(b.buy) - Number(b.fees)) -
          (Number(a.sell) - Number(a.buy) - Number(a.fees))
      )[0];

      this.addMessage(
        "🏆 TA MEILLEURE AFFAIRE\n\n" +
        best.name + "\nBénéfice estimé : " +
        (Number(best.sell) - Number(best.buy) -
          Number(best.fees)).toFixed(2) + " €",
        "bot"
      );
      return;
    }

    if (text.includes("bilan") || text.includes("analyse mes")) {
      this.addMessage(
        "📊 BILAN DEALHUNTER\n\n" +
        "Affaires : " + deals.length + "\n" +
        "Dépenses : " + spent.toFixed(2) + " €\n" +
        "Bénéfice potentiel : " + profit.toFixed(2) + " €\n" +
        "Budget restant : " + (budget - spent).toFixed(2) + " €",
        "bot"
      );
      return;
    }

    if (text.startsWith("analyse ")) {
      const numbers = message.match(/-?\d+(?:[.,]\d+)?/g);

      if (numbers && numbers.length >= 2) {
        const buy = Number(numbers[0].replace(",", "."));
        const sell = Number(numbers[1].replace(",", "."));
        const fees = numbers[2]
          ? Number(numbers[2].replace(",", "."))
          : 0;

        if (buy < 0 || sell < 0 || fees < 0) {
          this.addMessage("Les montants doivent être positifs.", "bot");
          return;
        }

        const result = sell - buy - fees;
        const margin = buy > 0 ? result / buy * 100 : 0;

        this.addMessage(
          "🔍 ANALYSE DE TON ARTICLE\n\n" +
          "Achat : " + buy.toFixed(2) + " €\n" +
          "Revente : " + sell.toFixed(2) + " €\n" +
          "Frais : " + fees.toFixed(2) + " €\n\n" +
          "Bénéfice : " + result.toFixed(2) + " €\n" +
          "Rentabilité : " + margin.toFixed(1) + " %",
          "bot"
        );
        return;
      }
    }

    if (text.includes("combien") || text.includes("affaires")) {
      this.addMessage(
        "📦 Tu as " + deals.length +
        " affaire(s) enregistrée(s) dans DealHunter.",
        "bot"
      );
      return;
    }

    this.askAI(message);
  }
