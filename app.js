(function disneyApp() {
  "use strict";

  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || image.dataset.fallbackApplied) {
      return;
    }

    image.dataset.fallbackApplied = "true";
    image.src = "disney.png";
  }, true);

  const icons = {
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    list: '<path d="M5 3h14v18l-7-4-7 4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>'
  };

  const icon = (name) => (
    `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
  );

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

  const normalizeText = (value) => (
    String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
  );

  function load(key, fallback) {
    try {
      const storedValue = localStorage.getItem(`disney-plus-${key}`);
      return storedValue === null ? fallback : JSON.parse(storedValue) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function persist(key, value) {
    try {
      localStorage.setItem(`disney-plus-${key}`, JSON.stringify(value));
      return true;
    } catch {
      showNotice("Não foi possível salvar neste navegador.");
      return false;
    }
  }

  const catalog = Array.isArray(window.CATALOGO)
    ? window.CATALOGO.map((item, index) => ({ ...item, id: `c${index}` }))
    : [];
  const matches = Array.isArray(window.ESPORTES) ? window.ESPORTES : [];
  const themes = Array.isArray(window.TEMAS) ? window.TEMAS : [];
  const items = [...catalog, ...matches];

  const brands = [
    ["disney", "Disney", 8],
    ["pixar", "Pixar", 4],
    ["marvel", "Marvel", 22],
    ["star-wars", "Star Wars", 67],
    ["national-geographic", "National Geographic", 61],
    ["20th-century", "20th Century Studios", 99]
  ];

  const profileCharacters = [
    { id: "elsa", name: "Elsa", catalogIndex: 0 },
    { id: "simba", name: "Simba", catalogIndex: 1 },
    { id: "woody", name: "Woody", catalogIndex: 2 },
    { id: "nemo", name: "Nemo", catalogIndex: 3 },
    { id: "alegria", name: "Alegria", catalogIndex: 6 },
    { id: "moana", name: "Moana", catalogIndex: 8 },
    { id: "homem-de-ferro", name: "Homem de Ferro", catalogIndex: 20 },
    { id: "pantera-negra", name: "Pantera Negra", catalogIndex: 22 }
  ].filter((character) => catalog[character.catalogIndex]);

  let favorites = load("lista", []);
  const savedProfile = load("perfil", {});
  let profile = {
    nome: typeof savedProfile?.nome === "string" && savedProfile.nome.trim()
      ? savedProfile.nome
      : "Perfil",
    personagem: profileCharacters.some((character) => character.id === savedProfile?.personagem)
      ? savedProfile.personagem
      : "moana"
  };
  let recent = load("vistos", []);
  let page = "inicio";
  let filter = "Todos";
  let query = "";
  let order = "original";
  let hero = 0;
  let lastBrowsePage = "inicio";
  let noticeTimer;

  const heroItems = [8, 11, 22, 67]
    .map((index) => catalog[index])
    .filter(Boolean);

  const content = document.getElementById("content");
  const toast = document.getElementById("toast");
  const year = document.getElementById("current-year");

  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  function showNotice(message) {
    if (!toast) {
      return;
    }

    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => {
      toast.classList.remove("visible");
    }, 2600);
  }

  function updateProfile() {
    const avatar = document.querySelector(".avatar");
    if (!avatar) {
      return;
    }

    const character = profileCharacters.find((entry) => entry.id === profile.personagem);
    if (character) {
      avatar.innerHTML = `<img src="${escapeHtml(catalog[character.catalogIndex].poster)}" alt="">`;
      avatar.setAttribute("aria-label", `${profile.nome}, personagem ${character.name}`);
    } else {
      avatar.textContent = (profile.nome || "P").slice(0, 1).toUpperCase();
    }

    const profileLink = document.querySelector(".profile-link");
    if (profileLink) {
      profileLink.setAttribute("title", `Perfil · ${profile.nome}`);
    }
  }

  function matchArt(item) {
    const teamNames = item.title.split("×").map((name) => name.trim());
    const initials = teamNames.map((name) => (
      name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()
    ));

    return `
      <div class="match-art">
        ${teamNames.map((name, index) => `
          ${index ? '<span class="match-separator" aria-hidden="true">×</span>' : ""}
          <span class="match-badge" role="img" aria-label="${escapeHtml(name)}">${escapeHtml(initials[index] || "VS")}</span>
        `).join("")}
      </div>
    `;
  }

  function card(item, landscape = false, railCard = false) {
    const saved = favorites.includes(item.id);
    const isMatch = item.type === "jogo";
    const wideArt = landscape && item.backdrop && item.backdrop !== item.poster;
    const art = isMatch
      ? matchArt(item)
      : `<img src="${escapeHtml(wideArt ? item.backdrop : item.poster)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async">`;
    const meta = isMatch
      ? `${item.genre} · ${item.date}`
      : `${item.year} · ${item.genre}`;

    const classes = [
      "title-card",
      landscape || isMatch ? "wide" : "",
      landscape && !wideArt && !isMatch ? "poster-fill" : "",
      railCard ? "rail-card" : "",
      saved ? "saved" : ""
    ].filter(Boolean).join(" ");

    return `
      <button
        class="${classes}"
        data-detail="${item.id}"
        aria-label="Ver detalhes de ${escapeHtml(item.title)}"
      >
        <span class="card-art">
          ${art}
          <span class="saved-mark" aria-hidden="true">${icon("check")}</span>
        </span>
        <span class="card-title">${escapeHtml(item.title)}</span>
        <span class="card-meta">${escapeHtml(meta)}</span>
      </button>
    `;
  }

  function rail(title, entries, destination) {
    if (!entries.length) {
      return "";
    }

    return `
      <section class="content-section">
        <div class="section-heading">
          <h2>${escapeHtml(title)}</h2>
          <div class="rail-actions">
            ${destination ? `<a class="see-all" href="#${destination}">Ver tudo</a>` : ""}
            <button class="round-button" data-scroll="-1" aria-label="Anterior em ${escapeHtml(title)}">
              ${icon("left")}
            </button>
            <button class="round-button" data-scroll="1" aria-label="Próximo em ${escapeHtml(title)}">
              ${icon("right")}
            </button>
          </div>
        </div>
        <div class="rail">
          ${entries.map((item) => card(item, true, true)).join("")}
        </div>
      </section>
    `;
  }

  function heroMarkup() {
    if (!heroItems.length) {
      return "";
    }

    const item = heroItems[hero];
    const saved = favorites.includes(item.id);
    const template = document.getElementById("modelo-destaque");
    const section = template.content.firstElementChild.cloneNode(true);

    section.querySelector(".hero-image").src = item.backdrop;
    section.querySelector(".hero-image").alt = "";
    section.querySelector("h1").textContent = item.title;
    section.querySelector(".hero-content p").textContent = item.desc;
    section.querySelector("[data-detail]").dataset.detail = item.id;

    const listButton = section.querySelector("[data-favorite]");
    listButton.dataset.favorite = item.id;
    listButton.innerHTML = `${icon(saved ? "check" : "plus")} ${saved ? "Na minha lista" : "Minha lista"}`;

    section.querySelector(".hero-controls").innerHTML = heroItems.map((_, index) => `
      <button
        class="hero-dot ${index === hero ? "active" : ""}"
        data-hero="${index}"
        aria-label="Exibir destaque ${index + 1}"
        aria-pressed="${index === hero}"
      ></button>
    `).join("");

    return section.outerHTML;
  }

  function topicsFor(item) {
    if (!item.id.startsWith("c")) {
      return [];
    }

    const index = Number(item.id.slice(1));
    return themes.filter((theme) => theme.items.includes(index));
  }

  function similarity(item, reference) {
    const referenceTopics = topicsFor(reference);
    const sharedTopics = topicsFor(item).filter((topic) => (
      referenceTopics.some((referenceTopic) => referenceTopic.id === topic.id)
    ));
    const weights = {
      espaco: 4,
      alienigenas: 5,
      herois: 4,
      magia: 3,
      aventura: 2,
      familia: 1
    };

    return sharedTopics.reduce((score, topic) => (
      score + (weights[topic.id] || 2)
    ), 0)
      + (item.genre === reference.genre ? 3 : 0)
      + (item.type === reference.type ? 1 : 0);
  }

  function relatedTo(reference, candidates, limit = 8) {
    return candidates
      .filter((item) => item.id !== reference.id)
      .map((item) => ({ item, score: similarity(item, reference) }))
      .sort((first, second) => second.score - first.score)
      .slice(0, limit)
      .map((entry) => entry.item);
  }

  function personalizedRail() {
    const references = [...recent, ...favorites]
      .map((id) => catalog.find((item) => item.id === id))
      .filter(Boolean)
      .slice(0, 6);

    if (!references.length) {
      return "";
    }

    const candidates = catalog.filter((item) => (
      !recent.includes(item.id) && !favorites.includes(item.id)
    ));
    const ranked = candidates
      .map((item) => ({
        item,
        score: references.reduce((total, reference, index) => (
          total + similarity(item, reference) / (index + 1)
        ), 0)
      }))
      .filter((entry) => entry.score > 2)
      .sort((first, second) => second.score - first.score)
      .slice(0, 8)
      .map((entry) => entry.item);

    return rail("Para você", ranked, null);
  }

  function home() {
    content.innerHTML = `
      ${heroMarkup()}
      <div class="content-wrap">
        <section class="content-section brand-section">
          <div class="section-heading">
            <h2>Explore as marcas</h2>
          </div>
          <div class="brand-grid">
            ${brands.map(([id, name, index]) => `
              <a class="brand-tile" href="#marca/${id}" aria-label="${escapeHtml(name)}">
                <img
                  class="brand-image"
                  src="${escapeHtml(catalog[index]?.backdrop || "")}"
                  alt=""
                  loading="lazy"
                >
                <img
                  class="brand-logo brand-logo-${id}"
                  src="${id === "20th-century" ? "20th-century.svg" : `${id}.png`}"
                  alt=""
                >
              </a>
            `).join("")}
          </div>
        </section>
        ${personalizedRail()}
        ${rail("Para assistir", [11, 22, 67, 4, 29, 0, 20, 7].map((index) => catalog[index]).filter(Boolean), "filmes")}
        ${rail("Animação", catalog.filter((item) => item.type === "filme" && item.genre === "Animação").slice(0, 10), "filmes")}
        ${rail("Séries em destaque", [67, 68, 69, 70, 71, 73, 79, 80, 81].map((index) => catalog[index]).filter(Boolean), "series")}
        ${rail("Finais de futebol", matches, "futebol")}
      </div>
    `;
  }

  function listItems() {
    if (page === "filmes") {
      return catalog.filter((item) => item.type === "filme");
    }
    if (page === "series") {
      return catalog.filter((item) => item.type === "serie");
    }
    if (page === "futebol") {
      return matches;
    }
    if (page === "lista") {
      return items.filter((item) => favorites.includes(item.id));
    }
    if (page.startsWith("marca/")) {
      const brandId = page.slice(6);
      return catalog.filter((item) => item.brand === brandId);
    }
    if (page.startsWith("tema/")) {
      const themeId = page.slice(5);
      const theme = themes.find((item) => item.id === themeId);
      return theme
        ? catalog.filter((item) => theme.items.includes(Number(item.id.slice(1))))
        : [];
    }
    return items;
  }

  function titleForPage() {
    const titles = {
      filmes: "Filmes",
      series: "Séries",
      futebol: "Esportes",
      lista: "Minha lista",
      pesquisa: "Pesquisa"
    };

    if (page.startsWith("tema/")) {
      const themeId = page.slice(5);
      return themes.find((theme) => theme.id === themeId)?.label || "Temas";
    }
    if (page.startsWith("marca/")) {
      const brandId = page.slice(6);
      return brands.find((brand) => brand[0] === brandId)?.[1] || "Marcas";
    }
    return titles[page] || "";
  }

  function browse() {
    const searchPage = page === "pesquisa";
    const genres = searchPage
      ? ["Todos", "Filmes", "Séries", "Futebol"]
      : [
          "Todos",
          ...new Set(listItems().map((item) => item.genre))
        ];

    if (!searchPage) {
      genres.splice(
        1,
        genres.length - 1,
        ...genres.slice(1).sort((first, second) => (
          first.localeCompare(second, "pt-BR")
        ))
      );
    }

    const subtitles = {
      filmes: "Encontre filmes por gênero ou pesquise pelo título.",
      series: "Explore as séries disponíveis.",
      futebol: "Reviva finais históricas das principais competições.",
      lista: "Os títulos que você salvou ficam disponíveis neste navegador.",
      pesquisa: "Pesquise por título, gênero ou competição."
    };
    const subtitle = subtitles[page]
      || (page.startsWith("tema/")
        ? "Filmes e séries que combinam com este tema."
        : "Filmes e séries desta marca.");

    content.innerHTML = `
      <div class="content-wrap browse">
        <div class="page-heading">
          <h1>${escapeHtml(titleForPage())}</h1>
          <p>${escapeHtml(subtitle)}</p>
        </div>
        <div class="filter-bar">
          <label class="search-field">
            ${icon("search")}
            <input
              id="query"
              type="search"
              placeholder="${searchPage ? "Buscar no catálogo" : "Buscar nesta seção"}"
              value="${escapeHtml(query)}"
              aria-label="Buscar títulos"
            >
          </label>
          ${searchPage ? "" : `
            <select id="order" aria-label="Ordenar resultados">
              <option value="original">Ordem do catálogo</option>
              <option value="az">Título A–Z</option>
              <option value="year">Ano mais recente</option>
            </select>
          `}
        </div>
        <div
          class="filter-chips"
          aria-label="${searchPage ? "Tipo de conteúdo" : "Gênero"}"
        >
          ${genres.map((genre) => `
            <button
              class="chip ${filter === genre ? "active" : ""}"
              data-filter="${escapeHtml(genre)}"
              aria-pressed="${filter === genre}"
            >
              ${escapeHtml(genre)}
            </button>
          `).join("")}
        </div>
        <p class="result-count" id="result-count" aria-live="polite"></p>
        <div class="results-grid ${page === "futebol" ? "match-grid" : ""}" id="results"></div>
      </div>
    `;

    const queryInput = document.getElementById("query");
    queryInput.addEventListener("input", (event) => {
      query = event.target.value;
      results();
    });

    const orderSelect = document.getElementById("order");
    if (orderSelect) {
      orderSelect.value = order;
      orderSelect.addEventListener("change", (event) => {
        order = event.target.value;
        results();
      });
    }

    results();
  }

  function results() {
    const types = { Filmes: "filme", Séries: "serie", Futebol: "jogo" };
    let entries = listItems().filter((item) => {
      const matchesFilter = filter === "Todos"
        || (page === "pesquisa"
          ? item.type === types[filter]
          : item.genre === filter);
      const topicNames = topicsFor(item).map((topic) => topic.label).join(" ");
      const searchableText = normalizeText(
        `${item.title} ${item.original || ""} ${item.genre} ${topicNames}`
      );
      return matchesFilter && searchableText.includes(normalizeText(query));
    });

    if (order === "az") {
      entries = [...entries].sort((first, second) => (
        first.title.localeCompare(second.title, "pt-BR")
      ));
    }
    if (order === "year") {
      entries = [...entries].sort((first, second) => (
        Number(second.year || 0) - Number(first.year || 0)
      ));
    }

    const resultCount = document.getElementById("result-count");
    resultCount.textContent = `${entries.length} ${entries.length === 1 ? "resultado" : "resultados"}`;

    const resultsContainer = document.getElementById("results");
    resultsContainer.innerHTML = entries.length
      ? entries.map((item) => card(item)).join("")
      : `<div class="empty">${
          page === "lista" && !query
            ? "Sua lista está vazia. Adicione um título pelos detalhes."
            : "Nenhum resultado encontrado. Tente outro termo ou filtro."
        }</div>`;
  }

  function account() {
    const selectedCharacter = profileCharacters.find(
      (character) => character.id === profile.personagem
    ) || profileCharacters[0];

    content.innerHTML = `
      <div class="content-wrap browse">
        <div class="page-heading">
          <h1>Perfil</h1>
          <p>Escolha um personagem e deixe seu perfil com a sua cara.</p>
        </div>
        <form class="account-form" id="account-form">
          <div class="account-heading">
            <span class="account-avatar" id="account-avatar">
              <img src="${escapeHtml(catalog[selectedCharacter.catalogIndex].poster)}" alt="">
            </span>
            <div>
              <h2>${escapeHtml(profile.nome)}</h2>
              <p>Seu perfil</p>
            </div>
          </div>
          <label for="profile-name">Nome do perfil</label>
          <input id="profile-name" maxlength="24" required value="${escapeHtml(profile.nome)}">
          <fieldset class="character-picker">
            <legend>Escolha um personagem</legend>
            <div class="character-grid">
              ${profileCharacters.map((character) => `
                <label class="character-option">
                  <input
                    type="radio"
                    name="profile-character"
                    value="${character.id}"
                    ${character.id === profile.personagem ? "checked" : ""}
                  >
                  <span class="character-portrait">
                    <img
                      src="${escapeHtml(catalog[character.catalogIndex].poster)}"
                      alt=""
                      loading="lazy"
                    >
                  </span>
                  <span class="character-name">${escapeHtml(character.name)}</span>
                </label>
              `).join("")}
            </div>
          </fieldset>
          <button class="button light" type="submit">Salvar perfil</button>
        </form>
      </div>
    `;

    const nameInput = document.getElementById("profile-name");
    const characterInputs = content.querySelectorAll('input[name="profile-character"]');
    const accountAvatar = document.getElementById("account-avatar");
    const accountName = content.querySelector(".account-heading h2");

    nameInput.addEventListener("input", () => {
      accountName.textContent = nameInput.value.trim() || "Perfil";
    });

    characterInputs.forEach((input) => {
      input.addEventListener("change", () => {
        const character = profileCharacters.find((entry) => entry.id === input.value);
        if (character) {
          accountAvatar.innerHTML = `<img src="${escapeHtml(catalog[character.catalogIndex].poster)}" alt="">`;
        }
      });
    });

    document.getElementById("account-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();

      if (!name) {
        nameInput.focus();
        return;
      }

      const selectedInput = content.querySelector('input[name="profile-character"]:checked');
      profile = {
        nome: name,
        personagem: selectedInput?.value || selectedCharacter.id
      };
      persist("perfil", profile);
      updateProfile();
      showNotice("Perfil salvo.");
    });
  }

  function openDetails(id) {
    if (items.some((item) => item.id === id)) {
      location.hash = `titulo/${id}`;
    }
  }

  function detailPage(item) {
    const saved = favorites.includes(item.id);
    const itemTopics = topicsFor(item);
    const mainTopic = item.genre === "Aventura"
      && !itemTopics.some((topic) => topic.id === "espaco")
      ? itemTopics.find((topic) => topic.id === "aventura") || itemTopics[0]
      : itemTopics[0];
    const type = item.type === "filme"
      ? "Filme"
      : item.type === "serie"
        ? "Série"
        : "Esportes";
    const hasBackdrop = item.backdrop && item.backdrop !== item.poster;
    const art = item.type === "jogo"
      ? `<div class="detail-match">${matchArt(item)}</div>`
      : hasBackdrop
        ? `<img class="detail-backdrop" src="${escapeHtml(item.backdrop)}" alt="">`
        : `<img class="detail-poster" src="${escapeHtml(item.poster)}" alt="">`;
    const meta = item.type === "jogo"
      ? `${item.date} · ${item.score}`
      : `${item.year} · ${item.genre}`;

    let related = [];
    let more = [];
    if (mainTopic) {
      related = relatedTo(
        item,
        catalog.filter((candidate) => (
          (mainTopic.id !== "aventura" || candidate.type === item.type)
          && topicsFor(candidate).some((topic) => topic.id === mainTopic.id)
        ))
      );
    }

    const usedIds = new Set([item.id, ...related.map((entry) => entry.id)]);
    more = relatedTo(
      item,
      items.filter((candidate) => (
        candidate.type === item.type
        && candidate.genre === item.genre
        && !usedIds.has(candidate.id)
      ))
    );

    const heading = mainTopic
      ? mainTopic.heading
      : item.type === "jogo"
        ? "Mais finais"
        : `Mais ${item.type === "serie" ? "séries" : "filmes"} de ${item.genre.toLowerCase()}`;

    content.innerHTML = `
      <section class="detail-stage ${hasBackdrop ? "with-backdrop" : "with-poster"}">
        ${art}
        <div class="detail-shade"></div>
        <div class="detail-stage-content">
          <a class="back-link" href="#${lastBrowsePage}">
            ${icon("left")}
            Voltar
          </a>
          <span class="hero-label">${type}</span>
          <h1>${escapeHtml(item.title)}</h1>
          <p class="detail-meta">${escapeHtml(meta)}</p>
          <p class="detail-synopsis">${escapeHtml(item.desc)}</p>
          <button class="button light" data-favorite="${item.id}">
            ${icon(saved ? "check" : "plus")}
            ${saved ? "Remover da lista" : "Adicionar à lista"}
          </button>
        </div>
      </section>
      <div class="content-wrap detail-sections">
        ${itemTopics.length ? `
          <div class="topic-links" aria-label="Temas">
            ${itemTopics.map((topic) => `
              <a class="chip" href="#tema/${topic.id}">${escapeHtml(topic.label)}</a>
            `).join("")}
          </div>
        ` : ""}
        ${rail(heading, related, null)}
        ${rail(
          item.type === "jogo"
            ? "Outras partidas"
            : item.type === "serie"
              ? "Mais séries do mesmo gênero"
              : `Mais filmes de ${item.genre.toLowerCase()}`,
          more,
          null
        )}
      </div>
    `;
  }

  function toggleFavorite(id) {
    favorites = favorites.includes(id)
      ? favorites.filter((favoriteId) => favoriteId !== id)
      : [...favorites, id];

    persist("lista", favorites);
    const saved = favorites.includes(id);
    showNotice(saved ? "Adicionado à sua lista." : "Removido da sua lista.");

    document.querySelectorAll(`[data-detail="${id}"]`).forEach((element) => {
      element.classList.toggle("saved", saved);
    });
    document.querySelectorAll(`[data-favorite="${id}"]`).forEach((button) => {
      const label = saved
        ? (page.startsWith("titulo/") ? "Remover da lista" : "Na minha lista")
        : "Adicionar à lista";
      button.innerHTML = `${icon(saved ? "check" : "plus")} ${label}`;
    });

    if (page === "lista") {
      results();
    }
  }

  function navigate() {
    const requested = location.hash.slice(1) || "inicio";
    const detail = requested.startsWith("titulo/")
      ? items.find((item) => item.id === requested.slice(7))
      : null;
    const valid = [
      "inicio",
      "filmes",
      "series",
      "futebol",
      "pesquisa",
      "lista",
      "conta"
    ].includes(requested)
      || brands.some(([id]) => requested === `marca/${id}`)
      || themes.some((theme) => requested === `tema/${theme.id}`);

    if (page && !page.startsWith("titulo/")) {
      lastBrowsePage = page;
    }

    page = detail || valid ? requested : "inicio";
    filter = "Todos";
    query = "";
    order = "original";

    const activePage = detail ? lastBrowsePage : page;
    document.querySelectorAll("[data-nav]").forEach((link) => {
      const active = link.dataset.nav === activePage;
      link.classList.toggle("active", active);
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (detail) {
      recent = [detail.id, ...recent.filter((id) => id !== detail.id)].slice(0, 12);
      persist("vistos", recent);
      document.title = `${detail.title} · Disney+`;
      detailPage(detail);
    } else {
      const pageTitle = page === "inicio"
        ? "Início"
        : page === "conta"
          ? "Perfil"
          : titleForPage();
      document.title = `${pageTitle} · Disney+`;

      if (page === "inicio") {
        home();
      } else if (page === "conta") {
        account();
      } else {
        browse();
      }
    }

    window.scrollTo(0, 0);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest(
      "[data-detail],[data-favorite],[data-filter],[data-hero],[data-scroll]"
    );
    if (!button) {
      return;
    }

    const data = button.dataset;
    if (data.detail !== undefined) {
      openDetails(data.detail);
    } else if (data.favorite !== undefined) {
      toggleFavorite(data.favorite);
    } else if (data.filter !== undefined) {
      filter = data.filter;
      content.querySelectorAll("[data-filter]").forEach((chip) => {
        const active = chip.dataset.filter === filter;
        chip.classList.toggle("active", active);
        chip.setAttribute("aria-pressed", String(active));
      });
      results();
    } else if (data.hero !== undefined) {
      hero = Number(data.hero);
      const currentHero = content.querySelector(".hero");
      if (currentHero) {
        currentHero.outerHTML = heroMarkup();
      }
    } else if (data.scroll !== undefined) {
      const railElement = button.closest(".content-section")?.querySelector(".rail");
      if (railElement) {
        railElement.scrollBy({
          left: Number(data.scroll) * railElement.clientWidth * 0.8,
          behavior: "smooth"
        });
      }
    }
  });

  window.addEventListener("hashchange", navigate);
  updateProfile();
  navigate();
})();
