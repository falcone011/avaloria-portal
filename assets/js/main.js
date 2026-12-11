(() => {
  const languageSelect = document.getElementById("language");
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  const newsList = document.getElementById("news-list");
  const devlogList = document.getElementById("devlog-list");
  const galleryList = document.getElementById("gallery-list");
  const repository = "falcone011/avaloria-portal";
  let newsRequest = 0;
  let devlogRequest = 0;
  let galleryRequest = 0;

  function parseFrontMatter(markdown) {
    const match = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!match) return null;
    const yaml = match[1];
    const readScalar = (key) => {
      const found = yaml.match(new RegExp("^" + key + ":\\s*(.*)$", "m"));
      return found ? found[1].trim().replace(/^["\']|["\']$/g, "") : "";
    };
    const readText = (key) => {
      const block = yaml.match(new RegExp("^" + key + ":\\s*[|>]-?\\s*\\r?\\n((?:[ \\t]+.*(?:\\r?\\n|$))*)", "m"));
      if (block) return block[1].split(/\r?\n/).map(line => line.replace(/^\s{1,}/, "")).join(" ").trim();
      return readScalar(key);
    };
    const categoryLine = yaml.match(/^categories:[ \t]*(.*)$/m);
    let categories = [];
    if (categoryLine) {
      const value = categoryLine[1].trim();
      if (value.startsWith("[") && value.endsWith("]")) {
        categories = value.slice(1, -1).split(",").map(item => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
      } else if (value) {
        categories = [value.replace(/^["']|["']$/g, "")];
      } else {
        const categoryBlock = yaml.match(/^categories:[ \t]*\r?\n((?:[ \t]+-\s*.*(?:\r?\n|$))*)/m);
        categories = categoryBlock
          ? categoryBlock[1].split(/\r?\n/).map(line => line.trim().replace(/^-\s*/, "").replace(/^["']|["']$/g, "")).filter(Boolean)
          : [];
      }
    }
    return {
      title: readScalar("title"),
      summary: readText("summary"),
      date: readScalar("date"),
      image: readScalar("image"),
      description: readText("description"),
      video_url: readScalar("video_url"),
      categories
    };
  }

  function makePostCard(post, lang, label) {
    const card = document.createElement("article");
    card.className = "post-card";
        if (post.image && (post.image.startsWith("/") || post.image.startsWith("https://"))) {
      const image = document.createElement("img");
      image.src = post.image;
      image.alt = post.title;
      image.loading = "lazy";
      image.style.cssText = "width:100%;max-height:190px;object-fit:cover;margin-bottom:12px;";
      card.appendChild(image);
    }
    const date = document.createElement("span");
    date.className = "post-date";
    const parsedDate = post.date ? new Date(post.date) : null;
    date.textContent = parsedDate && !Number.isNaN(parsedDate.getTime())
      ? new Intl.DateTimeFormat(lang === "en" ? "en-US" : "pt-BR", { dateStyle: "medium" }).format(parsedDate)
      : label;
    card.appendChild(date);
    const heading = document.createElement("h3");
    heading.textContent = post.title || (lang === "en" ? "Untitled post" : "Publicação sem título");
    card.appendChild(heading);
    if (post.summary) {
      const summary = document.createElement("p");
      summary.textContent = post.summary;
      card.appendChild(summary);
    }
    return card;
  }

  async function fetchPosts(section, lang) {
    const folderLanguage = lang === "en" ? "en" : "pt";
    const listingUrl = "https://api.github.com/repos/" + repository +
      "/contents/content/" + section + "/" + folderLanguage + "?ref=main";
    const response = await fetch(listingUrl, { headers: { Accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error("GitHub API: " + response.status);
    const files = await response.json();
    const markdownFiles = files.filter(file => file.type === "file" && file.name.endsWith(".md"));
    const posts = await Promise.all(markdownFiles.map(async file => {
      const fileResponse = await fetch(file.download_url);
      if (!fileResponse.ok) throw new Error("Não foi possível ler " + file.name);
      return { ...parseFrontMatter(await fileResponse.text()), filename: file.name };
    }));
    return posts.filter(post => post && post.title)
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }

  async function loadNews(lang) {
    if (!newsList) return;
    const requestId = ++newsRequest;
    const dictionary = window.AVALORIA_TRANSLATIONS[lang] || window.AVALORIA_TRANSLATIONS.pt;
    try {
      const posts = await fetchPosts("news", lang);
      if (requestId !== newsRequest) return;
      newsList.replaceChildren();
      if (posts.length) posts.forEach(post => newsList.appendChild(makePostCard(post, lang, lang === "en" ? "NEWS" : "NOTÍCIA")));
      else showNewsPlaceholder(dictionary);
    } catch (error) {
      if (requestId !== newsRequest) return;
      showNewsPlaceholder(dictionary);
      console.error("Não foi possível carregar as notícias de Avalória:", error);
    }
  }

  async function loadDevlog(lang) {
    if (!devlogList) return;
    const requestId = ++devlogRequest;
    const dictionary = window.AVALORIA_TRANSLATIONS[lang] || window.AVALORIA_TRANSLATIONS.pt;
    try {
      const posts = await fetchPosts("devlog", lang);
      if (requestId !== devlogRequest) return;
      devlogList.replaceChildren();
      if (posts.length) {
        posts.forEach(post => {
          const card = makePostCard(post, lang, lang === "en" ? "DEVLOG" : "DIÁRIO");
          const link = document.createElement("a");
          link.className = "devlog-read-more";
          link.href = "devlog.html?post=" + encodeURIComponent(post.filename);
          link.textContent = lang === "en" ? "Read full entry →" : "Ler publicação completa →";
          card.appendChild(link);
          devlogList.appendChild(card);
        });
      } else {
        showDevlogPlaceholder(dictionary);
      }
    } catch (error) {
      if (requestId !== devlogRequest) return;
      showDevlogPlaceholder(dictionary);
      console.error("Não foi possível carregar o diário de Avalória:", error);
    }
  }

  function showNewsPlaceholder(dictionary) {
    newsList.replaceChildren();
    const card = document.createElement("article");
    card.className = "post-card";
    const label = document.createElement("span");
    label.className = "post-date";
    label.textContent = "DEVLOG";
    const heading = document.createElement("h3");
    heading.textContent = dictionary["news.placeholderTitle"];
    const paragraph = document.createElement("p");
    paragraph.textContent = dictionary["news.placeholderText"];
    card.append(label, heading, paragraph);
    newsList.appendChild(card);
  }

  function showDevlogPlaceholder(dictionary) {
    devlogList.replaceChildren();
    const card = document.createElement("article");
    card.className = "post-card devlog-placeholder";
    const rune = document.createElement("span");
    rune.className = "large-rune";
    rune.textContent = "✧";
    const paragraph = document.createElement("p");
    paragraph.textContent = dictionary["devlog.placeholder"];
    card.append(rune, paragraph);
    devlogList.appendChild(card);
  }

  const galleryCategories = ["weapons", "characters", "environments", "concepts"];
  let currentGalleryFilter = "all";
  let currentGallerySearch = "";
  let loadedGalleryPosts = [];

  function renderGalleryFilters(lang) {
    if (!galleryList) return;
    let searchWrap = document.getElementById("gallery-search-wrap");
    if (!searchWrap) {
      searchWrap = document.createElement("div");
      searchWrap.id = "gallery-search-wrap";
      searchWrap.className = "gallery-search-wrap";
      galleryList.parentNode.insertBefore(searchWrap, galleryList);
    }
    searchWrap.replaceChildren();
    const searchLabel = document.createElement("label");
    searchLabel.className = "gallery-search-label";
    searchLabel.htmlFor = "gallery-search";
    searchLabel.textContent = lang === "en" ? "Search the gallery" : "Buscar na galeria";
    const searchInput = document.createElement("input");
    searchInput.id = "gallery-search";
    searchInput.className = "gallery-search-input";
    searchInput.type = "search";
    searchInput.placeholder = lang === "en" ? "Search by title or description..." : "Buscar por título ou descrição...";
    searchInput.value = currentGallerySearch;
    searchInput.autocomplete = "off";
    searchInput.addEventListener("input", () => {
      currentGallerySearch = searchInput.value.trim().toLocaleLowerCase(lang === "en" ? "en" : "pt-BR");
      renderGalleryPosts(lang);
    });
    searchWrap.append(searchLabel, searchInput);
    let controls = document.getElementById("gallery-filters");
    if (!controls) {
      controls = document.createElement("div");
      controls.id = "gallery-filters";
      controls.className = "gallery-filters";
      controls.setAttribute("role", "group");
      controls.setAttribute("aria-label", lang === "en" ? "Filter gallery by category" : "Filtrar galeria por categoria");
      galleryList.parentNode.insertBefore(controls, galleryList);
    }
    controls.replaceChildren();
    const labels = lang === "en"
      ? { all: "All", weapons: "Weapons", characters: "Characters", environments: "Environments", concepts: "Concept Art" }
      : { all: "Tudo", weapons: "Armas", characters: "Personagens", environments: "Cenários", concepts: "Conceitos" };
    ["all", ...galleryCategories].forEach(category => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gallery-filter" + (currentGalleryFilter === category ? " is-active" : "");
      button.textContent = labels[category];
      button.setAttribute("aria-pressed", String(currentGalleryFilter === category));
      button.addEventListener("click", () => {
        currentGalleryFilter = category;
        renderGalleryFilters(lang);
        renderGalleryPosts(lang);
      });
      controls.appendChild(button);
    });
  }

  function renderGalleryPosts(lang) {
    if (!galleryList) return;
    closeLightbox();
    const categoryPosts = currentGalleryFilter === "all"
      ? loadedGalleryPosts
      : loadedGalleryPosts.filter(post => post.categories.includes(currentGalleryFilter));
    const visiblePosts = categoryPosts.filter(post => {
      if (!currentGallerySearch) return true;
      const searchableText = [post.title, post.description, post.categories.join(" ")].join(" ")
        .toLocaleLowerCase(lang === "en" ? "en" : "pt-BR");
      return searchableText.includes(currentGallerySearch);
    });
    galleryList.replaceChildren();
    if (!visiblePosts.length) {
      const empty = document.createElement("p");
      empty.className = "gallery-empty";
      empty.textContent = currentGallerySearch
        ? (lang === "en" ? "No results found. Try another search." : "Nenhum resultado encontrado. Tente outra busca.")
        : (lang === "en" ? "No publications in this category yet." : "Ainda não há publicações nesta categoria.");
      galleryList.appendChild(empty);
      return;
    }
    visiblePosts.forEach(post => {
      const card = document.createElement("article");
      card.className = "gallery-card";
      card.dataset.categories = post.categories.join(" ");
      if (post.image && (post.image.startsWith("/") || post.image.startsWith("https://"))) {
        const image = document.createElement("img");
        image.src = post.image;
        image.alt = post.title || "";
        image.loading = "lazy";
        image.tabIndex = 0;
        image.setAttribute("role", "button");
        image.setAttribute("aria-label", (lang === "en" ? "Enlarge image: " : "Ampliar imagem: ") + (post.title || ""));
        card.appendChild(image);
      }
      const details = document.createElement("div");
      details.className = "gallery-card-content";
      const heading = document.createElement("h3");
      heading.textContent = post.title || (lang === "en" ? "Untitled image" : "Imagem sem título");
      details.appendChild(heading);
      if (post.description) {
        const description = document.createElement("p");
        description.textContent = post.description;
        details.appendChild(description);
      }
      if (post.video_url && post.video_url.startsWith("https://")) {
        const videoLink = document.createElement("a");
        videoLink.href = post.video_url;
        videoLink.target = "_blank";
        videoLink.rel = "noopener noreferrer";
        videoLink.textContent = lang === "en" ? "Watch video ↗" : "Assistir vídeo ↗";
        details.appendChild(videoLink);
      }
      card.appendChild(details);
      galleryList.appendChild(card);
    });
  }

  async function loadGallery(lang) {
    if (!galleryList) return;
    const requestId = ++galleryRequest;
    const dictionary = window.AVALORIA_TRANSLATIONS[lang] || window.AVALORIA_TRANSLATIONS.pt;
    try {
      const posts = await fetchPosts("gallery", lang);
      if (requestId !== galleryRequest) return;
      loadedGalleryPosts = posts;
      if (!posts.length) {
        showGalleryPlaceholder(dictionary);
        return;
      }
      if (!galleryCategories.some(category => posts.some(post => post.categories.includes(category)))) {
        // Sem categorias cadastradas, os filtros continuam disponíveis e as publicações aparecem em "Tudo".
      }
      renderGalleryFilters(lang);
      currentGalleryFilter = "all";
      renderGalleryFilters(lang);
      renderGalleryPosts(lang);
    } catch (error) {
      if (requestId !== galleryRequest) return;
      showGalleryPlaceholder(dictionary);
      console.error("Não foi possível carregar a galeria de Avalória:", error);
    }
  }

  // Visualizador ampliado da galeria, com navegação por setas.
  const lightbox = document.createElement("div");
  lightbox.className = "gallery-lightbox";
  lightbox.hidden = true;
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Visualizador de imagens");
  lightbox.innerHTML = `
    <button class="lightbox-close" type="button" aria-label="Fechar imagem">×</button>
    <button class="lightbox-arrow lightbox-previous" type="button" aria-label="Imagem anterior">‹</button>
    <figure class="lightbox-figure">
      <img class="lightbox-image" alt="">
      <figcaption class="lightbox-caption"></figcaption>
    </figure>
    <button class="lightbox-arrow lightbox-next" type="button" aria-label="Próxima imagem">›</button>
    <p class="lightbox-counter" aria-live="polite"></p>
  `;
  document.body.appendChild(lightbox);

  const lightboxImage = lightbox.querySelector(".lightbox-image");
  const lightboxCaption = lightbox.querySelector(".lightbox-caption");
  const lightboxCounter = lightbox.querySelector(".lightbox-counter");
  const lightboxClose = lightbox.querySelector(".lightbox-close");
  const lightboxPrevious = lightbox.querySelector(".lightbox-previous");
  const lightboxNext = lightbox.querySelector(".lightbox-next");
  let galleryItems = [];
  let currentGalleryIndex = 0;
  let lastGalleryTrigger = null;

  function refreshGalleryItems() {
    galleryItems = Array.from(galleryList.querySelectorAll(".gallery-card img"))
      .map(image => ({
        src: image.currentSrc || image.src,
        alt: image.alt,
        title: image.closest(".gallery-card")?.querySelector("h3")?.textContent || image.alt
      }));
  }

  function showLightboxImage(index) {
    if (!galleryItems.length) return;
    currentGalleryIndex = (index + galleryItems.length) % galleryItems.length;
    const item = galleryItems[currentGalleryIndex];
    lightboxImage.src = item.src;
    lightboxImage.alt = item.alt;
    lightboxCaption.textContent = item.title;
    lightboxCounter.textContent = (currentGalleryIndex + 1) + " / " + galleryItems.length;
    const multiple = galleryItems.length > 1;
    lightboxPrevious.hidden = !multiple;
    lightboxNext.hidden = !multiple;
  }

  function openLightbox(index, trigger) {
    refreshGalleryItems();
    if (!galleryItems.length) return;
    lastGalleryTrigger = trigger;
    showLightboxImage(index);
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
    lightboxClose.focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxImage.removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    if (lastGalleryTrigger?.isConnected) lastGalleryTrigger.focus();
  }

  galleryList.addEventListener("click", (event) => {
    const image = event.target.closest(".gallery-card img");
    if (!image) return;
    const images = Array.from(galleryList.querySelectorAll(".gallery-card img"));
    openLightbox(images.indexOf(image), image);
  });
  galleryList.addEventListener("keydown", (event) => {
    if ((event.key !== "Enter" && event.key !== " ") || !event.target.matches(".gallery-card img")) return;
    event.preventDefault();
    const images = Array.from(galleryList.querySelectorAll(".gallery-card img"));
    openLightbox(images.indexOf(event.target), event.target);
  });
  lightboxClose.addEventListener("click", closeLightbox);
  lightboxPrevious.addEventListener("click", () => showLightboxImage(currentGalleryIndex - 1));
  lightboxNext.addEventListener("click", () => showLightboxImage(currentGalleryIndex + 1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") showLightboxImage(currentGalleryIndex - 1);
    if (event.key === "ArrowRight") showLightboxImage(currentGalleryIndex + 1);
  });

  function showGalleryPlaceholder(dictionary) {
    galleryList.replaceChildren();
    const placeholder = document.createElement("div");
    placeholder.className = "gallery-placeholder";
    const rune = document.createElement("span");
    rune.textContent = "✥";
    const paragraph = document.createElement("p");
    paragraph.textContent = dictionary["gallery.placeholder"];
    placeholder.append(rune, paragraph);
    galleryList.appendChild(placeholder);
  }

  function applyLanguage(lang) {
    const dictionary = window.AVALORIA_TRANSLATIONS[lang] || window.AVALORIA_TRANSLATIONS.pt;
    document.documentElement.lang = lang === "en" ? "en" : "pt-BR";
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const value = dictionary[element.dataset.i18n];
      if (value !== undefined) element.innerHTML = value;
    });
    document.title = lang === "en" ? "Avalória — A new kingdom is being forged" : "Avalória — Um novo reino está sendo forjado";
    try { localStorage.setItem("avaloria-language", lang); } catch (_) {}
    loadNews(lang);
    loadDevlog(lang);
    loadGallery(lang);
  }

  let savedLanguage = "pt";
  try { savedLanguage = localStorage.getItem("avaloria-language") || "pt"; } catch (_) {}
  languageSelect.value = savedLanguage;
  applyLanguage(savedLanguage);
  languageSelect.addEventListener("change", (event) => applyLanguage(event.target.value));

  menuButton.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }));

  // Seleciona a seção pelo ponto de leitura abaixo do cabeçalho fixo.
  const sectionLinks = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const observedSections = sectionLinks
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const setActiveSection = (id) => {
    sectionLinks.forEach(link => {
      const active = link.getAttribute("href") === "#" + id;
      link.classList.toggle("active-section", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  let sectionTicking = false;
  const updateActiveSection = () => {
    sectionTicking = false;
    const header = document.querySelector(".site-header");
    const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    const readingLine = Math.max(headerBottom + 24, 110);
    let current = observedSections[0];
    for (const section of observedSections) {
      if (section.getBoundingClientRect().top <= readingLine) current = section;
      else break;
    }
    if (current) setActiveSection(current.id);
  };
  const requestSectionUpdate = () => {
    if (sectionTicking) return;
    sectionTicking = true;
    window.requestAnimationFrame(updateActiveSection);
  };

  sectionLinks.forEach(link => link.addEventListener("click", () => {
    const id = link.getAttribute("href").slice(1);
    setActiveSection(id);
    // Recalcula após o início da rolagem suave para manter o item correto.
    window.setTimeout(requestSectionUpdate, 350);
  }));
  window.addEventListener("scroll", requestSectionUpdate, { passive: true });
  window.addEventListener("resize", requestSectionUpdate);
  window.addEventListener("load", requestSectionUpdate);
  observedSections.forEach(section => { section.style.scrollMarginTop = "90px"; });
  updateActiveSection();
})();