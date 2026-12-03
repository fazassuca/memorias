let memorias = [];
let filaAleatoria = [];
let memoriaAtualIndex = -1;
let slideAtual = 0;
let vistasNoCiclo = 0;
let mapaInstancia = null;
let mapaLayerPins = null;
let timelineScrollRaf = null;
const CLUSTER_RAIO_PX = 44;

// Endpoint futuro do backend para criação automática de arquivos pessoais (arquivopessoal.de/<slug>)
const CREATE_SERVICE_URL = "";

const DECADA_CORES = {
  1960: "#7B614F",
  1970: "#8C6D46",
  1980: "#A4533E",
  1990: "#9B6F2B",
  2000: "#2F6655",
  2010: "#335675",
  2020: "#6F496B",
  2030: "#4A5568"
};

// Views e Navegação
const views = {
  reader: document.getElementById("view-reader"),
  timeline: document.getElementById("view-timeline"),
  map: document.getElementById("view-map"),
  references: document.getElementById("view-references"),
  about: document.getElementById("view-about"),
  create: document.getElementById("view-create")
};
const navButtons = document.querySelectorAll("[data-view]");

// Elementos do Leitor
const elImg = document.getElementById("slide-image");
const elPrevSlide = document.getElementById("prev-slide");
const elNextSlide = document.getElementById("next-slide");
const elSlideCounter = document.getElementById("slide-counter");
const elSlideDots = document.getElementById("slide-dots");

const elYear = document.getElementById("memory-year");
const elCity = document.getElementById("memory-city");
const elTitle = document.getElementById("memory-title");
const elTags = document.getElementById("memory-tags");
const elText = document.getElementById("memory-text");
const elMemoryReferences = document.getElementById("memory-references");
const elMemoryReferencesList = document.getElementById("memory-references-list");
const elCycleCounter = document.getElementById("cycle-counter");
const elNextRandom = document.getElementById("next-random");

const elTimelineYears = document.getElementById("timeline-years");
const elTimelineTrack = document.getElementById("timeline-track");
const elMapLegend = document.getElementById("map-legend");
const elReferencesList = document.getElementById("references-list");

const elCreateForm = document.getElementById("create-form");
const elCreateSlug = document.getElementById("create-slug");
const elCreateEmail = document.getElementById("create-email");
const elCreateFeedback = document.getElementById("create-feedback");

const elOverlay = document.getElementById("filter-overlay");
const elFilterType = document.getElementById("filter-type");
const elFilterHeading = document.getElementById("filter-heading");
const elFilterResults = document.getElementById("filter-results");
const elCloseDrawer = document.getElementById("close-drawer");
const elThemeToggle = document.getElementById("theme-toggle");

// --- MODO CLARO / ESCURO ---
function aplicarTema(tema) {
  document.documentElement.setAttribute("data-theme", tema);
  localStorage.setItem("diario_tema", tema);
  if (elThemeToggle) {
    elThemeToggle.textContent = tema === "dark" ? "Claro" : "Escuro";
  }
}

const temaSalvo =
  localStorage.getItem("diario_tema") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
aplicarTema(temaSalvo);

if (elThemeToggle) {
  elThemeToggle.addEventListener("click", () => {
    const atual = document.documentElement.getAttribute("data-theme");
    aplicarTema(atual === "dark" ? "light" : "dark");
  });
}

// --- UTILITÁRIOS ---
function obterCapaMemoria(mem) {
  const imgs = Array.isArray(mem.imagens) ? mem.imagens : [];
  if (mem.capa && imgs.includes(mem.capa)) return mem.capa;
  return imgs[0] || "";
}

function obterIndicacoesMemoria(mem) {
  if (!Array.isArray(mem.indicacoes)) return [];
  return mem.indicacoes
    .map((item) => ({
      nome: String(item?.nome || "").trim(),
      autor: String(item?.autor || "").trim()
    }))
    .filter((item) => item.nome || item.autor);
}

function obterDecada(ano) {
  const n = Number(ano);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n / 10) * 10;
}

function corDaDecada(decada) {
  if (!decada) return "#1A1A1A";
  if (DECADA_CORES[decada]) return DECADA_CORES[decada];
  const hue = (Math.abs(decada) * 7) % 360;
  return `hsl(${hue}, 34%, 38%)`;
}

function abrirMemoriaPorIndice(idx) {
  filaAleatoria = filaAleatoria.filter((i) => i !== idx);
  renderizarMemoria(idx);
  mudarView("reader");
}

// --- CARREGAMENTO DOS DADOS ---
async function carregarMemorias() {
  try {
    const res = await fetch(`memorias.json?t=${Date.now()}`, { cache: "no-store" });
    memorias = await res.json();
    if (!memorias.length) return;
    gerarNovaFila();
    proximaAleatoria();
    construirTimeline();
    construirIndicacoes();
  } catch (err) {
    elTitle.textContent = "Erro ao carregar memorias.json";
    elText.innerHTML = "<p>Verifique se o arquivo memorias.json está na mesma pasta do site.</p>";
  }
}

// --- NAVEGAÇÃO ENTRE PÁGINAS ---
function mudarView(nomeView) {
  Object.entries(views).forEach(([chave, el]) => {
    if (el) el.classList.toggle("hidden", chave !== nomeView);
  });

  document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === nomeView);
  });

  if (nomeView === "map") {
    iniciarMapa();
    setTimeout(() => {
      if (mapaInstancia) {
        mapaInstancia.invalidateSize();
        atualizarPinsMapa();
      }
    }, 100);
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => mudarView(btn.dataset.view));
});

// --- MODO ALEATÓRIO SEM REPETIÇÃO ---
function gerarNovaFila() {
  filaAleatoria = memorias.map((_, i) => i);
  for (let i = filaAleatoria.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [filaAleatoria[i], filaAleatoria[j]] = [filaAleatoria[j], filaAleatoria[i]];
  }
  if (filaAleatoria.length > 1 && filaAleatoria[0] === memoriaAtualIndex) {
    [filaAleatoria[0], filaAleatoria[1]] = [filaAleatoria[1], filaAleatoria[0]];
  }
  vistasNoCiclo = 0;
}

function proximaAleatoria() {
  if (filaAleatoria.length === 0) gerarNovaFila();
  const proximoIndex = filaAleatoria.shift();
  vistasNoCiclo++;
  renderizarMemoria(proximoIndex);
}

function renderizarMemoria(index) {
  memoriaAtualIndex = index;
  const mem = memorias[index];
  slideAtual = 0;

  elYear.textContent = mem.ano;
  elCity.textContent = mem.lugar;
  elTitle.textContent = mem.titulo;

  elText.innerHTML = formatarTexto(mem.texto);

  elTags.innerHTML = "";
  (mem.tags || []).forEach((tag) => {
    const btn = document.createElement("button");
    btn.className = "tag-btn";
    btn.textContent = `#${tag}`;
    btn.addEventListener("click", () => abrirFiltro("tag", tag));
    elTags.appendChild(btn);
  });

  renderizarIndicacoesMemoria(mem);

  elCycleCounter.textContent = `${String(vistasNoCiclo).padStart(2, "0")} / ${String(memorias.length).padStart(2, "0")} no ciclo`;
  atualizarSlideshow();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderizarIndicacoesMemoria(mem) {
  if (!elMemoryReferences || !elMemoryReferencesList) return;
  const indicacoes = obterIndicacoesMemoria(mem);
  elMemoryReferencesList.innerHTML = "";

  if (!indicacoes.length) {
    elMemoryReferences.classList.add("hidden");
    return;
  }

  indicacoes.forEach((ref) => {
    const li = document.createElement("li");
    li.className = "references-inline-item";
    const nomeHtml = ref.nome ? `<strong>${escapeHtml(ref.nome)}</strong>` : "";
    const autorHtml = ref.autor ? `<span>${ref.nome ? " — " : ""}${escapeHtml(ref.autor)}</span>` : "";
    li.innerHTML = `${nomeHtml}${autorHtml}`;
    elMemoryReferencesList.appendChild(li);
  });

  elMemoryReferences.classList.remove("hidden");
}

function atualizarSlideshow() {
  const imagens = memorias[memoriaAtualIndex].imagens || [];
  if (!imagens.length) {
    elImg.src = "";
    elSlideCounter.textContent = "00 / 00";
    return;
  }

  elImg.src = imagens[slideAtual];
  const total = imagens.length;
  elSlideCounter.textContent = `${String(slideAtual + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

  const mostrarControles = total > 1;
  elPrevSlide.classList.toggle("hidden", !mostrarControles);
  elNextSlide.classList.toggle("hidden", !mostrarControles);

  elSlideDots.innerHTML = "";
  if (mostrarControles) {
    imagens.forEach((_, idx) => {
      const dot = document.createElement("button");
      dot.className = `dot ${idx === slideAtual ? "active" : ""}`;
      dot.addEventListener("click", () => {
        slideAtual = idx;
        atualizarSlideshow();
      });
      elSlideDots.appendChild(dot);
    });
  }
}

// --- TIMELINE HORIZONTAL ---
function atualizarBotaoAnoAtivo(anoAtivo) {
  if (!elTimelineYears) return;
  elTimelineYears.querySelectorAll(".year-jump-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.year === String(anoAtivo));
  });
}

function construirTimeline() {
  elTimelineTrack.innerHTML = "";
  if (elTimelineYears) elTimelineYears.innerHTML = "";

  const porAno = {};
  memorias.forEach((mem, idx) => {
    const ano = mem.ano;
    if (!porAno[ano]) porAno[ano] = [];
    porAno[ano].push({ mem, idx });
  });

  const anosOrdenados = Object.keys(porAno).sort((a, b) => Number(a) - Number(b));

  anosOrdenados.forEach((ano, anoIdx) => {
    const grupo = document.createElement("div");
    grupo.className = "timeline-year-group";
    grupo.dataset.year = ano;

    const marcador = document.createElement("div");
    marcador.className = "timeline-year-marker";
    marcador.textContent = ano;
    grupo.appendChild(marcador);

    porAno[ano].forEach(({ mem, idx }) => {
      const card = document.createElement("article");
      card.className = "gallery-card";
      const thumb = obterCapaMemoria(mem);
      card.innerHTML = `
        <div class="gallery-frame">
          <img src="${thumb}" alt="${escapeHtml(mem.titulo)}" loading="lazy" />
        </div>
        <h3 class="gallery-card-title">${escapeHtml(mem.titulo)}</h3>
        <div class="gallery-card-meta">${escapeHtml(mem.lugar)}</div>
      `;
      card.addEventListener("click", () => abrirMemoriaPorIndice(idx));
      grupo.appendChild(card);
    });

    elTimelineTrack.appendChild(grupo);

    if (elTimelineYears) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `year-jump-btn${anoIdx === 0 ? " active" : ""}`;
      btn.dataset.year = ano;
      btn.textContent = ano;
      btn.addEventListener("click", () => {
        const destino = Math.max(0, grupo.offsetLeft - elTimelineTrack.offsetLeft - 32);
        elTimelineTrack.scrollTo({ left: destino, behavior: "smooth" });
        atualizarBotaoAnoAtivo(ano);
      });
      elTimelineYears.appendChild(btn);
    }
  });
}

elTimelineTrack.addEventListener(
  "wheel",
  (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      elTimelineTrack.scrollLeft += e.deltaY;
    }
  },
  { passive: false }
);

elTimelineTrack.addEventListener("scroll", () => {
  if (timelineScrollRaf) return;
  timelineScrollRaf = requestAnimationFrame(() => {
    timelineScrollRaf = null;
    const grupos = elTimelineTrack.querySelectorAll(".timeline-year-group");
    if (!grupos.length) return;
    const pos = elTimelineTrack.scrollLeft + elTimelineTrack.offsetLeft + 120;
    let anoVisivel = grupos[0].dataset.year;
    grupos.forEach((g) => {
      if (g.offsetLeft <= pos) anoVisivel = g.dataset.year;
    });
    atualizarBotaoAnoAtivo(anoVisivel);
  });
});

// --- INDICAÇÕES (REFERÊNCIAS) ---
function construirIndicacoes() {
  if (!elReferencesList) return;
  elReferencesList.innerHTML = "";

  const agrupadas = new Map();
  memorias.forEach((mem, idx) => {
    obterIndicacoesMemoria(mem).forEach((ref) => {
      const chave = `${ref.nome.toLowerCase()}|${ref.autor.toLowerCase()}`;
      if (!agrupadas.has(chave)) {
        agrupadas.set(chave, {
          nome: ref.nome,
          autor: ref.autor,
          memorias: []
        });
      }
      const entry = agrupadas.get(chave);
      if (!entry.memorias.some((m) => m.idx === idx)) {
        entry.memorias.push({ mem, idx });
      }
    });
  });

  const lista = Array.from(agrupadas.values()).sort((a, b) =>
    (a.nome || a.autor).localeCompare(b.nome || b.autor, "pt-BR", { sensitivity: "base" })
  );

  if (!lista.length) {
    elReferencesList.innerHTML = '<p class="references-empty">Nenhuma indicação publicada ainda. Adicione referências pelo Gerenciador para vê-las aqui.</p>';
    return;
  }

  lista.forEach((ref) => {
    const card = document.createElement("article");
    card.className = `reference-card${ref.memorias.length === 1 ? " is-single" : ""}`;

    const info = document.createElement("div");
    info.className = "reference-info";
    info.innerHTML = `
      <h2 class="reference-name">${escapeHtml(ref.nome || ref.autor)}</h2>
      ${ref.nome && ref.autor ? `<p class="reference-author">${escapeHtml(ref.autor)}</p>` : ""}
    `;

    const links = document.createElement("div");
    links.className = "reference-memories";
    ref.memorias.forEach(({ mem, idx }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "reference-memory-btn";
      btn.textContent = `${mem.titulo} · ${mem.ano} →`;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirMemoriaPorIndice(idx);
      });
      links.appendChild(btn);
    });

    if (ref.memorias.length === 1) {
      card.addEventListener("click", () => abrirMemoriaPorIndice(ref.memorias[0].idx));
    }

    card.appendChild(info);
    card.appendChild(links);
    elReferencesList.appendChild(card);
  });
}

// --- MAPA INTERATIVO (OpenStreetMap) ---
function obterPontosMapa() {
  const porChave = new Map();
  memorias.forEach((mem, idx) => {
    if (!Array.isArray(mem.coords) || mem.coords.length !== 2) return;
    const lat = Number(mem.coords[0]);
    const lng = Number(mem.coords[1]);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const chave = `${mem.lugar}|${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (!porChave.has(chave)) {
      porChave.set(chave, {
        lugar: mem.lugar,
        coords: [lat, lng],
        itens: []
      });
    }
    porChave.get(chave).itens.push({ mem, idx });
  });
  return Array.from(porChave.values());
}

function agruparPorProximidade(pontos) {
  const projetados = pontos.map((p) => ({
    ponto: p,
    px: mapaInstancia.latLngToLayerPoint(p.coords)
  }));

  const usados = new Set();
  const clusters = [];

  for (let i = 0; i < projetados.length; i++) {
    if (usados.has(i)) continue;
    usados.add(i);

    const grupo = [projetados[i].ponto];
    const origem = projetados[i].px;

    for (let j = i + 1; j < projetados.length; j++) {
      if (usados.has(j)) continue;
      if (origem.distanceTo(projetados[j].px) <= CLUSTER_RAIO_PX) {
        usados.add(j);
        grupo.push(projetados[j].ponto);
      }
    }

    const somaLat = grupo.reduce((acc, p) => acc + p.coords[0], 0);
    const somaLng = grupo.reduce((acc, p) => acc + p.coords[1], 0);
    const itens = grupo.flatMap((p) => p.itens);
    const lugaresUnicos = [...new Set(grupo.map((p) => p.lugar))];

    clusters.push({
      coords: [somaLat / grupo.length, somaLng / grupo.length],
      pontos: grupo,
      itens,
      total: itens.length,
      lugaresUnicos,
      isCluster: grupo.length > 1
    });
  }

  return clusters;
}

function estiloPinPorDecadas(itens) {
  const decadas = [...new Set(itens.map(({ mem }) => obterDecada(mem.ano)).filter(Boolean))].sort(
    (a, b) => a - b
  );
  if (decadas.length === 1) {
    const cor = corDaDecada(decadas[0]);
    return { background: cor, ring: cor, label: `${decadas[0]}s` };
  }
  return {
    background: "#1A1A1A",
    ring: "#1A1A1A",
    label: decadas.length > 1 ? decadas.map((d) => `${d}s`).join(", ") : ""
  };
}

function renderizarLegendaMapa(pontos) {
  if (!elMapLegend) return;
  const decadas = [
    ...new Set(
      pontos.flatMap((p) => p.itens.map(({ mem }) => obterDecada(mem.ano))).filter(Boolean)
    )
  ].sort((a, b) => a - b);

  elMapLegend.innerHTML = "";
  if (!decadas.length) {
    elMapLegend.classList.add("hidden");
    return;
  }

  const titulo = document.createElement("span");
  titulo.className = "map-legend-title";
  titulo.textContent = "Décadas:";
  elMapLegend.appendChild(titulo);

  decadas.forEach((decada) => {
    const item = document.createElement("span");
    item.className = "map-legend-item";
    item.innerHTML = `<span class="map-legend-dot" style="background:${corDaDecada(decada)}"></span>${decada}s`;
    elMapLegend.appendChild(item);
  });

  elMapLegend.classList.remove("hidden");
}

function atualizarPinsMapa() {
  if (!mapaInstancia || !mapaLayerPins) return;
  mapaLayerPins.clearLayers();

  const pontos = obterPontosMapa();
  renderizarLegendaMapa(pontos);

  const clusters = agruparPorProximidade(pontos);
  clusters.forEach((cluster) => {
    const tamanho = cluster.isCluster ? 34 : 28;
    const metade = tamanho / 2;
    const estiloPin = estiloPinPorDecadas(cluster.itens);
    const icon = L.divIcon({
      className: cluster.isCluster ? "custom-pin cluster-pin" : "custom-pin",
      html: String(cluster.total),
      iconSize: [tamanho, tamanho],
      iconAnchor: [metade, metade]
    });

    const marker = L.marker(cluster.coords, { icon });
    const aplicarCorPin = () => {
      const el = marker.getElement();
      if (!el) return;
      el.style.setProperty("background", estiloPin.background, "important");
      el.style.setProperty("--pin-color", estiloPin.background);
      el.style.setProperty("--pin-ring", estiloPin.ring);
    };
    marker.on("add", aplicarCorPin);
    marker.addTo(mapaLayerPins);
    aplicarCorPin();

    const sufixoDecada = estiloPin.label ? ` · ${estiloPin.label}` : "";
    if (cluster.isCluster) {
      const previewLugares =
        cluster.lugaresUnicos.length > 3
          ? `${cluster.lugaresUnicos.slice(0, 3).join(", ")} +${cluster.lugaresUnicos.length - 3}`
          : cluster.lugaresUnicos.join(", ");
      marker.bindTooltip(
        `${previewLugares} (${cluster.total} memórias${sufixoDecada} — clique para separar)`,
        {
          direction: "top",
          offset: [0, -14]
        }
      );

      marker.on("click", () => {
        const bounds = L.latLngBounds(cluster.pontos.map((p) => p.coords));
        const coordsIguais = bounds.getNorthEast().equals(bounds.getSouthWest());
        const zoomAtual = mapaInstancia.getZoom();
        const zoomMax = mapaInstancia.getMaxZoom();

        if (!coordsIguais && zoomAtual < zoomMax) {
          const zoomAlvo = mapaInstancia.getBoundsZoom(bounds, false, [80, 80]);
          if (zoomAlvo > zoomAtual) {
            mapaInstancia.flyToBounds(bounds, { padding: [80, 80], maxZoom: zoomMax, duration: 0.45 });
          } else {
            mapaInstancia.flyTo(bounds.getCenter(), Math.min(zoomMax, zoomAtual + 2), { duration: 0.45 });
          }
          return;
        }

        renderizarResultadosDrawer("Proximidade", cluster.lugaresUnicos.join(", "), cluster.itens);
      });
    } else {
      const ponto = cluster.pontos[0];
      marker.bindTooltip(`${ponto.lugar} (${cluster.total}${sufixoDecada})`, {
        direction: "top",
        offset: [0, -12]
      });
      marker.on("click", () => renderizarResultadosDrawer("Lugar", ponto.lugar, ponto.itens));
    }
  });
}

function iniciarMapa() {
  if (mapaInstancia) return;

  mapaInstancia = L.map("map-container", { zoomControl: true }).setView([-14.235, -51.925], 3);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    maxZoom: 18
  }).addTo(mapaInstancia);

  mapaLayerPins = L.layerGroup().addTo(mapaInstancia);
  mapaInstancia.on("zoomend", atualizarPinsMapa);

  const pontos = obterPontosMapa();
  if (pontos.length > 0) {
    mapaInstancia.fitBounds(
      pontos.map((p) => p.coords),
      { padding: [60, 60], maxZoom: 6 }
    );
  }
  atualizarPinsMapa();
}

// --- CRIE O SEU ---
if (elCreateSlug) {
  elCreateSlug.addEventListener("input", () => {
    elCreateSlug.value = elCreateSlug.value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]/g, "");
  });
}

if (elCreateForm) {
  elCreateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const slug = elCreateSlug.value.trim();
    const email = elCreateEmail.value.trim();
    if (!slug || !email) return;

    if (!CREATE_SERVICE_URL) {
      elCreateFeedback.innerHTML = `O endereço <strong>arquivopessoal.de/${escapeHtml(slug)}</strong> e o envio de código para <strong>${escapeHtml(email)}</strong> dependem da ativação do servidor de contas e armazenamento de fotos (o site atual roda de forma estática no GitHub Pages). Assim que o domínio e a infraestrutura em nuvem estiverem conectados, a criação automática funcionará por aqui.`;
      elCreateFeedback.classList.remove("hidden");
      return;
    }

    try {
      const res = await fetch(CREATE_SERVICE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Não foi possível criar o arquivo.");
      elCreateFeedback.textContent =
        data.message || `Enviamos um código de acesso para ${email} para ativar arquivopessoal.de/${slug}.`;
      elCreateFeedback.classList.remove("hidden");
    } catch (err) {
      elCreateFeedback.textContent = `Erro ao iniciar criação: ${err.message}`;
      elCreateFeedback.classList.remove("hidden");
    }
  });
}

// --- FILTROS (DRAWER LATERAL) ---
function renderizarResultadosDrawer(rotuloTipo, titulo, itens) {
  elFilterType.textContent = rotuloTipo;
  elFilterHeading.textContent = titulo;

  elFilterResults.innerHTML = "";
  itens.forEach(({ mem, idx }) => {
    const li = document.createElement("li");
    li.className = "filter-item";
    const thumb = obterCapaMemoria(mem);
    li.innerHTML = `
      <img class="filter-thumb" src="${thumb}" alt="" />
      <div>
        <div class="filter-item-title">${escapeHtml(mem.titulo)}</div>
        <div class="filter-item-meta">${escapeHtml(String(mem.ano))} · ${escapeHtml(mem.lugar)}</div>
      </div>
    `;
    li.addEventListener("click", () => {
      fecharFiltro();
      abrirMemoriaPorIndice(idx);
    });
    elFilterResults.appendChild(li);
  });

  elOverlay.classList.remove("hidden");
}

function abrirFiltro(tipo, valor) {
  const titulos = { ano: "Ano", lugar: "Lugar", tag: "Tag" };
  const titulo = tipo === "tag" ? `#${valor}` : valor;

  const filtradas = memorias
    .map((mem, idx) => ({ mem, idx }))
    .filter(({ mem }) => {
      if (tipo === "ano") return String(mem.ano) === String(valor);
      if (tipo === "lugar") return mem.lugar === valor;
      if (tipo === "tag") return (mem.tags || []).includes(valor);
      return false;
    });

  renderizarResultadosDrawer(titulos[tipo], titulo, filtradas);
}

function fecharFiltro() {
  elOverlay.classList.add("hidden");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function formatarTexto(texto) {
  return texto
    .split(/\n+/)
    .filter((p) => p.trim() !== "")
    .map((linha) => {
      const limpa = escapeHtml(linha.trim());
      const formatada = limpa
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");

      if (limpa.startsWith("&gt;")) {
        return `<blockquote>${formatada.replace(/^&gt;\s*/, "")}</blockquote>`;
      }
      return `<p>${formatada}</p>`;
    })
    .join("");
}

// --- EVENTOS ---
elNextRandom.addEventListener("click", proximaAleatoria);
elYear.addEventListener("click", () => abrirFiltro("ano", memorias[memoriaAtualIndex].ano));
elCity.addEventListener("click", () => abrirFiltro("lugar", memorias[memoriaAtualIndex].lugar));

elPrevSlide.addEventListener("click", () => {
  const total = memorias[memoriaAtualIndex].imagens.length;
  slideAtual = (slideAtual - 1 + total) % total;
  atualizarSlideshow();
});

elNextSlide.addEventListener("click", () => {
  const total = memorias[memoriaAtualIndex].imagens.length;
  slideAtual = (slideAtual + 1) % total;
  atualizarSlideshow();
});

elCloseDrawer.addEventListener("click", fecharFiltro);
elOverlay.addEventListener("click", (e) => {
  if (e.target === elOverlay) fecharFiltro();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") fecharFiltro();
  if (!elOverlay.classList.contains("hidden") || views.reader.classList.contains("hidden")) return;
  if (e.key === "ArrowRight" && memorias[memoriaAtualIndex]?.imagens.length > 1) elNextSlide.click();
  if (e.key === "ArrowLeft" && memorias[memoriaAtualIndex]?.imagens.length > 1) elPrevSlide.click();
});

carregarMemorias();
