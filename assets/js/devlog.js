(() => {
  const repository = "falcone011/avaloria-portal";
  const article = document.getElementById("devlog-article");
  const pagination = document.getElementById("devlog-pagination");
  const languageSelect = document.getElementById("language");
  const params = new URLSearchParams(location.search);
  const filename = params.get("post");
  const safeName = /^[a-zA-Z0-9._-]+\.md$/.test(filename || "") ? filename : "";
  let currentLanguage = "pt";

  function readFrontMatter(markdown) {
    const match = markdown.match(/^---\\s*\\r?\\n([\\s\\S]*?)\\r?\\n---(?:\\r?\\n|$)/);
    if (!match) return { metadata: {}, body: markdown };
    const metadata = {};
    match[1].split(/\\r?\\n/).forEach(line => {
      const pair = line.match(/^([a-zA-Z0-9_-]+):\\s*(.*)$/);
      if (pair) metadata[pair[1]] = pair[2].trim().replace(/^["']|["']$/g, "");
    });
    return { metadata, body: markdown.slice(match[0].length).trim() };
  }

  function inlineMarkdown(text) {
    const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return escaped
      .replace(/!\\[([^\\]]*)\\]\\((https?:[^)]+)\\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\\[([^\\]]+)\\]\\((https?:[^)]+)\\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>")
      .replace(/\\*([^*]+)\\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  function renderMarkdown(markdown) {
    const lines = markdown.split(/\\r?\\n/);
    const output = [];
    let paragraph = [];
    let listType = "";
    const flushParagraph = () => {
      if (paragraph.length) output.push("<p>" + inlineMarkdown(paragraph.join(" ")) + "</p>");
      paragraph = [];
    };
    const closeList = () => {
      if (listType) output.push("</" + listType + ">");
      listType = "";
    };
    lines.forEach(line => {
      const trimmed = line.trim();
      const heading = trimmed.match(/^(#{1,3})\\s+(.+)$/);
      const item = trimmed.match(/^([-*]|\\d+\\.)\\s+(.+)$/);
      if (!trimmed) { flushParagraph(); closeList(); return; }
      if (heading) {
        flushParagraph(); closeList();
        const level = heading[1].length;
        output.push("<h" + level + ">" + inlineMarkdown(heading[2]) + "</h" + level + ">");
      } else if (item) {
        flushParagraph();
        const type = /^\\d/.test(item[1]) ? "ol" : "ul";
        if (listType !== type) { closeList(); output.push("<" + type + ">"); listType = type; }
        output.push("<li>" + inlineMarkdown(item[2]) + "</li>");
      } else if (/^---+$/.test(trimmed)) {
        flushParagraph(); closeList(); output.push("<hr>");
      } else {
        closeList(); paragraph.push(trimmed);
      }
    });
    flushParagraph(); closeList();
    return output.join("");
  }

  function setLanguage(lang) {
    currentLanguage = lang;
    document.documentElement.lang = lang === "en" ? "en" : "pt-BR";
    document.querySelectorAll("[data-pt][data-en]").forEach(el => { el.textContent = el.dataset[lang]; });
    document.querySelector(".language-label").textContent = lang === "en" ? "Language" : "Idioma";
    try { localStorage.setItem("avaloria-language", lang); } catch (_) {}
  }

  function formatDate(value, lang) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(lang === "en" ? "en-US" : "pt-BR", { dateStyle: "long" }).format(date);
  }

  async function load() {
    if (!safeName) throw new Error("Publicação não encontrada.");
    const url = "https://api.github.com/repos/" + repository + "/contents/content/devlog/" + currentLanguage + "/" + encodeURIComponent(safeName) + "?ref=main";
    const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error("Publicação não encontrada.");
    const file = await response.json();
    const markdown = decodeURIComponent(escape(atob(file.content.replace(/\\n/g, ""))));
    const { metadata, body } = readFrontMatter(markdown);
    article.replaceChildren();
    const date = document.createElement("p");
    date.className = "devlog-article-date";
    date.textContent = formatDate(metadata.date, currentLanguage);
    const title = document.createElement("h1");
    title.textContent = metadata.title || (currentLanguage === "en" ? "Development diary" : "Diário de desenvolvimento");
    article.append(date, title);
    if (metadata.image) {
      const image = document.createElement("img");
      image.className = "devlog-cover";
      image.src = metadata.image;
      image.alt = metadata.title || "";
      article.appendChild(image);
    }
    const content = document.createElement("div");
    content.className = "devlog-content";
    content.innerHTML = renderMarkdown(body);
    article.appendChild(content);
    document.title = (metadata.title || "Avalória") + " — Avalória";
    await loadPagination();
  }

  async function loadPagination() {
    const response = await fetch("https://api.github.com/repos/" + repository + "/contents/content/devlog/" + currentLanguage + "?ref=main", { headers: { Accept: "application/vnd.github+json" } });
    if (!response.ok) return;
    const files = (await response.json()).filter(file => file.type === "file" && file.name.endsWith(".md")).sort((a,b) => b.name.localeCompare(a.name));
    const index = files.findIndex(file => file.name === safeName);
    const previous = files[index + 1];
    const next = files[index - 1];
    pagination.replaceChildren();
    [[previous, currentLanguage === "en" ? "← Older entry" : "← Publicação anterior"], [next, currentLanguage === "en" ? "Newer entry →" : "Próxima publicação →"]].forEach(([file,label]) => {
      if (!file) return;
      const link = document.createElement("a");
      link.href = "devlog.html?post=" + encodeURIComponent(file.name);
      link.textContent = label;
      pagination.appendChild(link);
    });
  }

  let saved = "pt";
  try { saved = localStorage.getItem("avaloria-language") || "pt"; } catch (_) {}
  languageSelect.value = saved;
  setLanguage(saved);
  languageSelect.addEventListener("change", () => {
    setLanguage(languageSelect.value);
    load().catch(showError);
  });
  function showError(error) {
    article.innerHTML = "";
    const message = document.createElement("p");
    message.className = "devlog-error";
    message.textContent = currentLanguage === "en" ? "This entry could not be found in the selected language." : "Não foi possível encontrar esta publicação no idioma selecionado.";
    article.appendChild(message);
    console.error(error);
  }
  load().catch(showError);
})();