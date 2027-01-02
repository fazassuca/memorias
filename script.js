let memorias = [];
let filaAleatoria = [];
let memoriaAtualIndex = -1;
let slideAtual = 0;
let vistasNoCiclo = 0;
let mapaInstancia = null;
let mapaLayerPins = null;
let timelineScrollRaf = null;
const CLUSTER_RAIO_PX = 44;

// Configuração injetada pelo Cloudflare Worker em arquivopessoal.de/<slug>
const ARCHIVE_CFG = window.__ARCHIVE_CONFIG__ || null;
const CLOUDFLARE_MODE = Boolean(ARCHIVE_CFG && ARCHIVE_CFG.mode === "cloudflare");
const ARCHIVE_SLUG = (ARCHIVE_CFG && ARCHIVE_CFG.slug) || "";
const CREATE_SERVICE_URL = CLOUDFLARE_MODE ? "/api/auth/create" : "";
const VERIFY_OTP_URL = CLOUDFLARE_MODE ? "/api/auth/verify-code" : "";
let parallaxRaf = null;
let parallaxAtivo = false;
let arquivoCarregado = false;
let isSlidingRuler = false;

const DONATION_CONFIG = {
  pixCode:
    "00020126770014br.gov.bcb.pix0122joao.faissal@gmail.com0229Doacao para o Arquivo Pessoal5204000053039865802BR5918JOAO FAISSAL GOMES6009Sao Paulo62290525REC6B1220B63690C53876034163049DED",
  picpayBaseUrl: "",
  picpayLinksPorValor: {
    "10": "https://link.picpay.com/p/17984005916b316a4f33588",
    "25": "https://link.picpay.com/p/17984006716b316a9fe4baa",
    "50": "https://link.picpay.com/p/17984007156b316acb269ce"
  }
};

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
  cloud: document.getElementById("view-cloud"),
  album: document.getElementById("view-album"),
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

const elSlideshowContainer = document.getElementById("slideshow-container");
const elCloudStage = document.getElementById("cloud-stage");
const elAlbumBook = document.getElementById("album-book");
const elAlbumCounter = document.getElementById("album-page-counter");
const elAlbumPrevBtn = document.getElementById("album-prev-btn");
const elAlbumNextBtn = document.getElementById("album-next-btn");
const elAlbumPrintBtn = document.getElementById("album-print-btn");
const elTimelineDecades = document.getElementById("timeline-decades");
const elTimelineActiveYear = document.getElementById("timeline-active-year");
const elTimelineSlider = document.getElementById("timeline-slider");
const elTimelineTrack = document.getElementById("timeline-track");
const elMapLegend = document.getElementById("map-legend");
const elReferencesList = document.getElementById("references-list");

const elCreateForm = document.getElementById("create-form");
const elCreateSlug = document.getElementById("create-slug");
const elCreateEmail = document.getElementById("create-email");
const elCreateTerms = document.getElementById("create-terms");
const elCreateFeedback = document.getElementById("create-feedback");
const elCreateOtpForm = document.getElementById("create-otp-form");
const elCreateOtpCode = document.getElementById("create-otp-code");
const elCreateOtpFeedback = document.getElementById("create-otp-feedback");

const elApp = document.getElementById("app");
const elEditorFab = document.getElementById("editor-fab");
const elPrivateScreen = document.getElementById("private-screen");
const elPrivateParallax = document.getElementById("private-parallax-layer");
const elPrivateBrandBtn = document.getElementById("private-brand-btn");
const elPrivateCreateBtn = document.getElementById("private-create-btn");
const elBrand = document.querySelector(".brand");

if (elEditorFab && CLOUDFLARE_MODE) {
  elEditorFab.href = ARCHIVE_SLUG ? `/${encodeURIComponent(ARCHIVE_SLUG)}/editor` : "/editor";
}

const elMobileMenuBtn = document.getElementById("mobile-menu-btn");
const elMobileMenuOverlay = document.getElementById("mobile-menu-overlay");
const elMobileMenuClose = document.getElementById("mobile-menu-close");
const elMobileThemeToggle = document.getElementById("mobile-theme-toggle");

const elA11yToggleBtn = document.getElementById("a11y-toggle-btn");
const elA11yCloseBtn = document.getElementById("a11y-close-btn");
const elA11yPanel = document.getElementById("a11y-panel");
const elA11yContrastBtn = document.getElementById("a11y-contrast-btn");
const elA11ySpacingBtn = document.getElementById("a11y-spacing-btn");
const elA11yMotionBtn = document.getElementById("a11y-motion-btn");

const elDonationModal = document.getElementById("donation-modal");
const elCloseDonationModal = document.getElementById("close-donation-modal");
const elCopyPixBtn = document.getElementById("copy-pix-btn");
const elCopyPixStatus = document.getElementById("copy-pix-status");
const elPixCodeField = document.getElementById("pix-code-field");
const elPicpayDonateBtn = document.getElementById("picpay-donate-btn");
const elPicpayNote = document.getElementById("picpay-note");

const elTermsModal = document.getElementById("terms-modal");
const elOpenTermsBtn = document.getElementById("open-terms-btn");
const elCloseTermsModal = document.getElementById("close-terms-modal");
const elAcceptTermsModalBtn = document.getElementById("accept-terms-modal-btn");

const elPrivacyNotice = document.getElementById("privacy-notice");
const elPrivacyNoticeClose = document.getElementById("privacy-notice-close");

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
  if (elMobileThemeToggle) {
    elMobileThemeToggle.textContent =
      tema === "dark" ? "Alternar tema (Claro)" : "Alternar tema (Escuro)";
  }
}

const temaSalvo =
  localStorage.getItem("diario_tema") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
aplicarTema(temaSalvo);

[elThemeToggle, elMobileThemeToggle].forEach((btn) => {
  if (!btn) return;
  btn.addEventListener("click", () => {
    const atual = document.documentElement.getAttribute("data-theme");
    aplicarTema(atual === "dark" ? "light" : "dark");
  });
});

// --- ACESSIBILIDADE ---
const A11Y_SCALES = { normal: "1", large: "1.12", xlarge: "1.24" };
let a11yState = { size: "normal", contrast: false, spacing: false, motion: false };
try {
  const salvo = JSON.parse(localStorage.getItem("diario_a11y") || "null");
  if (salvo && typeof salvo === "object") a11yState = { ...a11yState, ...salvo };
} catch {}

function aplicarAcessibilidade() {
  document.documentElement.style.setProperty("--font-scale", A11Y_SCALES[a11yState.size] || "1");
  document.documentElement.toggleAttribute("data-contrast", Boolean(a11yState.contrast));
  if (a11yState.contrast) document.documentElement.setAttribute("data-contrast", "high");
  else document.documentElement.removeAttribute("data-contrast");

  if (a11yState.spacing) document.documentElement.setAttribute("data-spacing", "wide");
  else document.documentElement.removeAttribute("data-spacing");

  if (a11yState.motion) document.documentElement.setAttribute("data-reduce-motion", "true");
  else document.documentElement.removeAttribute("data-reduce-motion");

  document.querySelectorAll("[data-a11y-size]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.a11ySize === a11yState.size);
  });

  const atualizarSwitch = (btn, ativo) => {
    if (!btn) return;
    btn.setAttribute("aria-pressed", ativo ? "true" : "false");
    btn.textContent = ativo ? "Ativado" : "Desativado";
  };
  atualizarSwitch(elA11yContrastBtn, a11yState.contrast);
  atualizarSwitch(elA11ySpacingBtn, a11yState.spacing);
  atualizarSwitch(elA11yMotionBtn, a11yState.motion);

  try {
    localStorage.setItem("diario_a11y", JSON.stringify(a11yState));
  } catch {}
}

aplicarAcessibilidade();

if (elA11yToggleBtn && elA11yPanel) {
  elA11yToggleBtn.addEventListener("click", () => {
    const abrir = elA11yPanel.classList.contains("hidden");
    elA11yPanel.classList.toggle("hidden", !abrir);
    elA11yToggleBtn.setAttribute("aria-expanded", abrir ? "true" : "false");
  });
}
if (elA11yCloseBtn && elA11yPanel) {
  elA11yCloseBtn.addEventListener("click", () => {
    elA11yPanel.classList.add("hidden");
    elA11yToggleBtn?.setAttribute("aria-expanded", "false");
  });
}
document.querySelectorAll("[data-a11y-size]").forEach((btn) => {
  btn.addEventListener("click", () => {
    a11yState.size = btn.dataset.a11ySize;
    aplicarAcessibilidade();
  });
});
if (elA11yContrastBtn) {
  elA11yContrastBtn.addEventListener("click", () => {
    a11yState.contrast = !a11yState.contrast;
    aplicarAcessibilidade();
  });
}
if (elA11ySpacingBtn) {
  elA11ySpacingBtn.addEventListener("click", () => {
    a11yState.spacing = !a11yState.spacing;
    aplicarAcessibilidade();
  });
}
if (elA11yMotionBtn) {
  elA11yMotionBtn.addEventListener("click", () => {
    a11yState.motion = !a11yState.motion;
    aplicarAcessibilidade();
    if (a11yState.motion) pararParalaxePrivado();
  });
}

// --- MENU MOBILE TELA CHEIA ---
function fecharMenuMobile() {
  if (!elMobileMenuOverlay) return;
  elMobileMenuOverlay.classList.add("hidden");
  elMobileMenuBtn?.setAttribute("aria-expanded", "false");
}

if (elMobileMenuBtn && elMobileMenuOverlay) {
  elMobileMenuBtn.addEventListener("click", () => {
    elA11yPanel?.classList.add("hidden");
    elMobileMenuOverlay.classList.remove("hidden");
    elMobileMenuBtn.setAttribute("aria-expanded", "true");
  });
}
if (elMobileMenuClose) {
  elMobileMenuClose.addEventListener("click", fecharMenuMobile);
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

// --- TELA PRIVADA E PARALAXE ---
function iniciarParalaxePrivado() {
  if (!elPrivateParallax || parallaxAtivo || a11yState.motion) return;
  parallaxAtivo = true;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  const onMove = (e) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    targetX = -nx * 30;
    targetY = -ny * 22;
  };

  window.addEventListener("mousemove", onMove, { passive: true });
  elPrivateParallax._cleanupMove = () => window.removeEventListener("mousemove", onMove);

  const animar = (tempo) => {
    if (!parallaxAtivo) return;
    const driftX = Math.sin(tempo * 0.00045) * 8;
    const driftY = Math.cos(tempo * 0.00038) * 6;
    currentX += (targetX + driftX - currentX) * 0.065;
    currentY += (targetY + driftY - currentY) * 0.065;
    elPrivateParallax.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
    parallaxRaf = requestAnimationFrame(animar);
  };
  parallaxRaf = requestAnimationFrame(animar);
}

function pararParalaxePrivado() {
  parallaxAtivo = false;
  if (parallaxRaf) {
    cancelAnimationFrame(parallaxRaf);
    parallaxRaf = null;
  }
  if (elPrivateParallax?._cleanupMove) {
    elPrivateParallax._cleanupMove();
    elPrivateParallax._cleanupMove = null;
  }
}

function configurarMenuSemArquivo() {
  ["reader", "timeline", "cloud", "album", "map", "references"].forEach((viewName) => {
    document
      .querySelectorAll(`.nav-btn[data-view="${viewName}"], .mobile-nav-link[data-view="${viewName}"]`)
      .forEach((btn) => {
        btn.classList.add("hidden");
      });
  });
}

function ativarTelaPrivada() {
  if (!elPrivateScreen) return;
  if (elApp) elApp.classList.add("hidden");
  elPrivateScreen.classList.remove("hidden");
  iniciarParalaxePrivado();
}

if (elPrivateBrandBtn) {
  elPrivateBrandBtn.addEventListener("click", () => {
    if (CLOUDFLARE_MODE) {
      window.location.href = "/";
      return;
    }
    pararParalaxePrivado();
    if (elPrivateScreen) elPrivateScreen.classList.add("hidden");
    if (elApp) elApp.classList.remove("hidden");
    if (!arquivoCarregado) configurarMenuSemArquivo();
    mudarView("about");
  });
}

if (elPrivateCreateBtn) {
  elPrivateCreateBtn.addEventListener("click", () => {
    pararParalaxePrivado();
    if (elPrivateScreen) elPrivateScreen.classList.add("hidden");
    if (elApp) elApp.classList.remove("hidden");
    if (!arquivoCarregado) configurarMenuSemArquivo();
    mudarView("create");
  });
}

// --- CARREGAMENTO DOS DADOS ---
async function carregarMemorias() {
  try {
    if (CLOUDFLARE_MODE) {
      if (!ARCHIVE_SLUG || ARCHIVE_CFG?.rootLanding) {
        document.getElementById("root-hero")?.classList.remove("hidden");
        configurarMenuSemArquivo();
        mudarView("create");
        return;
      }

      const res = await fetch(`/api/archives/${encodeURIComponent(ARCHIVE_SLUG)}?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (!res.ok) throw new Error("Arquivo não encontrado");
      const data = await res.json();

      if (data.titulo) {
        document.title = data.titulo;
        if (elBrand) elBrand.textContent = data.titulo;
      }

      if (data.privado) {
        ativarTelaPrivada();
        return;
      }

      memorias = Array.isArray(data.memories) ? data.memories : [];
    } else {
      const [cfgRes, memRes] = await Promise.all([
        fetch(`config.json?t=${Date.now()}`, { cache: "no-store" }).catch(() => null),
        fetch(`memorias.json?t=${Date.now()}`, { cache: "no-store" })
      ]);

      if (cfgRes && cfgRes.ok) {
        const cfg = await cfgRes.json().catch(() => ({}));
        if (cfg.privado) {
          ativarTelaPrivada();
          return;
        }
      }

      memorias = await memRes.json();
    }

    if (!memorias.length) {
      elTitle.textContent = "Nenhuma memória publicada ainda";
      elText.innerHTML = "<p>Este arquivo pessoal ainda está vazio.</p>";
      return;
    }

    arquivoCarregado = true;
    gerarNovaFila();
    proximaAleatoria();
    construirTimeline();
    construirNuvem();
    construirAlbum();
    construirIndicacoes();
  } catch (err) {
    elTitle.textContent = "Erro ao carregar memórias";
    elText.innerHTML = "<p>Não foi possível carregar os dados deste arquivo.</p>";
  }
}

// --- NAVEGAÇÃO ENTRE PÁGINAS ---
function mudarView(nomeView) {
  let alvo = nomeView;
  if (alvo === "reader" && !arquivoCarregado) {
    alvo = "create";
  }

  Object.entries(views).forEach(([chave, el]) => {
    if (el) el.classList.toggle("hidden", chave !== alvo);
  });

  document.querySelectorAll(".nav-btn[data-view], .mobile-nav-link[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === alvo);
  });

  fecharMenuMobile();
  elA11yPanel?.classList.add("hidden");

  if (alvo === "cloud") {
    iniciarAnimacaoNuvem();
  } else {
    pararAnimacaoNuvem();
  }

  if (alvo === "map") {
    iniciarMapa();
    setTimeout(() => {
      if (mapaInstancia) {
        mapaInstancia.invalidateSize();
        atualizarPinsMapa();
      }
    }, 100);
  } else if (alvo !== "cloud") {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  animarEntradaView(alvo);
}

// --- ANIMAÇÕES GSAP (com respeito a Reduzir Movimentos) ---
function animarEntradaView(viewName) {
  if (a11yState.motion || typeof window.gsap === "undefined") return;
  const viewEl = views[viewName];
  if (!viewEl) return;

  if (viewName === "reader") {
    window.gsap.fromTo(
      [elYear, elCity, elTitle, elTags, elText],
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.45, stagger: 0.045, ease: "power2.out", clearProps: "transform" }
    );
  } else if (viewName === "timeline") {
    const cards = viewEl.querySelectorAll(".gallery-card");
    if (cards.length) {
      window.gsap.fromTo(
        cards,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.42, stagger: 0.035, ease: "power2.out", clearProps: "transform" }
      );
    }
  } else if (viewName === "references") {
    const cards = viewEl.querySelectorAll(".reference-card");
    if (cards.length) {
      window.gsap.fromTo(
        cards,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.35, stagger: 0.025, ease: "power2.out", clearProps: "transform" }
      );
    }
  } else if (viewName === "about") {
    const items = viewEl.querySelectorAll(".about-hero, .showcase-card");
    if (items.length) {
      window.gsap.fromTo(
        items,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: "power2.out", clearProps: "transform" }
      );
    }
  } else if (viewName === "create") {
    const items = viewEl.querySelectorAll(".root-hero-title, .root-hero-actions, .create-inner");
    if (items.length) {
      window.gsap.fromTo(
        items,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.07, ease: "power2.out", clearProps: "transform" }
      );
    }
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

  if (CLOUDFLARE_MODE && ARCHIVE_SLUG && mem.titulo) {
    fetch("/api/stats/memory-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: ARCHIVE_SLUG, titulo: mem.titulo }),
      keepalive: true
    }).catch(() => {});
  }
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

function atualizarSlideshow(direcao = 0) {
  const imagens = memorias[memoriaAtualIndex].imagens || [];
  if (!imagens.length) {
    elImg.src = "";
    elSlideCounter.textContent = "00 / 00";
    return;
  }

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
        const dir = idx > slideAtual ? 1 : idx < slideAtual ? -1 : 0;
        slideAtual = idx;
        atualizarSlideshow(dir);
      });
      elSlideDots.appendChild(dot);
    });
  }

  if (direcao !== 0 && !a11yState.motion) {
    const outClass = direcao > 0 ? "slide-out-left" : "slide-out-right";
    const enterClass = direcao > 0 ? "slide-enter-right" : "slide-enter-left";
    elImg.classList.remove("slide-out-left", "slide-out-right", "slide-enter-left", "slide-enter-right");
    elImg.classList.add(outClass);
    setTimeout(() => {
      elImg.src = imagens[slideAtual];
      elImg.classList.remove(outClass);
      elImg.classList.add(enterClass);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          elImg.classList.remove(enterClass);
        });
      });
    }, 150);
  } else {
    elImg.classList.remove("slide-out-left", "slide-out-right", "slide-enter-left", "slide-enter-right");
    elImg.src = imagens[slideAtual];
  }
}

// --- TIMELINE HORIZONTAL COM RÉGUA DE DÉCADAS ---
function atualizarReguaEstado(anoAtivo) {
  if (elTimelineActiveYear) {
    elTimelineActiveYear.textContent = anoAtivo ? String(anoAtivo) : "";
  }
  const decadaAtiva = obterDecada(anoAtivo);
  if (elTimelineDecades) {
    elTimelineDecades.querySelectorAll(".timeline-decade-btn").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.decade) === decadaAtiva);
    });
  }
}

function construirTimeline() {
  elTimelineTrack.innerHTML = "";
  if (elTimelineDecades) elTimelineDecades.innerHTML = "";

  const porAno = {};
  memorias.forEach((mem, idx) => {
    const ano = mem.ano;
    if (!porAno[ano]) porAno[ano] = [];
    porAno[ano].push({ mem, idx });
  });

  const anosOrdenados = Object.keys(porAno).sort((a, b) => Number(a) - Number(b));
  const primeiroGrupoPorDecada = new Map();

  anosOrdenados.forEach((ano) => {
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

    const decada = obterDecada(ano);
    if (decada && !primeiroGrupoPorDecada.has(decada)) {
      primeiroGrupoPorDecada.set(decada, { ano, grupo });
    }
  });

  if (elTimelineDecades) {
    const decadasOrdenadas = Array.from(primeiroGrupoPorDecada.keys()).sort((a, b) => a - b);
    decadasOrdenadas.forEach((decada, i) => {
      const alvo = primeiroGrupoPorDecada.get(decada);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `timeline-decade-btn${i === 0 ? " active" : ""}`;
      btn.dataset.decade = String(decada);
      btn.textContent = `${decada}s`;
      btn.title = `Ir para o primeiro ano da década de ${decada} (${alvo.ano})`;
      btn.addEventListener("click", () => {
        const destino = Math.max(0, alvo.grupo.offsetLeft - elTimelineTrack.offsetLeft - 32);
        elTimelineTrack.scrollTo({ left: destino, behavior: "smooth" });
        atualizarReguaEstado(alvo.ano);
      });
      elTimelineDecades.appendChild(btn);
    });
  }

  if (elTimelineSlider) elTimelineSlider.value = "0";
  if (anosOrdenados.length) atualizarReguaEstado(anosOrdenados[0]);
}

function obterAnoVisivelNaTimeline() {
  const grupos = elTimelineTrack.querySelectorAll(".timeline-year-group");
  if (!grupos.length) return "";
  const pos = elTimelineTrack.scrollLeft + elTimelineTrack.offsetLeft + 140;
  let anoVisivel = grupos[0].dataset.year;
  grupos.forEach((g) => {
    if (g.offsetLeft <= pos) anoVisivel = g.dataset.year;
  });
  return anoVisivel;
}

if (elTimelineSlider) {
  elTimelineSlider.addEventListener("input", () => {
    isSlidingRuler = true;
    const maxScroll = Math.max(0, elTimelineTrack.scrollWidth - elTimelineTrack.clientWidth);
    elTimelineTrack.style.scrollBehavior = "auto";
    elTimelineTrack.scrollLeft = (Number(elTimelineSlider.value) / 1000) * maxScroll;
    const anoVisivel = obterAnoVisivelNaTimeline();
    if (anoVisivel) atualizarReguaEstado(anoVisivel);
  });

  elTimelineSlider.addEventListener("change", () => {
    isSlidingRuler = false;
    elTimelineTrack.style.scrollBehavior = "";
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
    const anoVisivel = obterAnoVisivelNaTimeline();
    if (anoVisivel) atualizarReguaEstado(anoVisivel);
    if (!isSlidingRuler && elTimelineSlider) {
      const maxScroll = Math.max(1, elTimelineTrack.scrollWidth - elTimelineTrack.clientWidth);
      const progresso = Math.min(1, Math.max(0, elTimelineTrack.scrollLeft / maxScroll));
      elTimelineSlider.value = String(Math.round(progresso * 1000));
    }
  });
});

// --- NUVEM DE MEMÓRIAS (PARALAXE E PROFUNDIDADE) ---
let cloudItems = [];
let cloudRaf = null;
let cloudAtiva = false;
let cloudMouseTargetX = 0;
let cloudMouseTargetY = 0;
let cloudMouseCurX = 0;
let cloudMouseCurY = 0;

function construirNuvem() {
  if (!elCloudStage) return;
  elCloudStage.innerHTML = "";
  cloudItems = [];

  if (!memorias.length) return;

  const total = memorias.length;
  const cols = Math.max(2, Math.ceil(Math.sqrt(total * 1.4)));
  const rows = Math.max(2, Math.ceil(total / cols));

  memorias.forEach((mem, idx) => {
    // Camadas distintas de profundidade (0.24 = fundo, 1.0 = frente)
    const camadaTipo = idx % 3; // 0 = frente, 1 = meio, 2 = fundo
    const jitterZ = ((idx * 37) % 19) / 100;
    const depth =
      camadaTipo === 0
        ? Math.min(1, 0.8 + jitterZ * 0.9)
        : camadaTipo === 1
          ? 0.5 + jitterZ * 0.9
          : 0.24 + jitterZ * 0.8;

    const mobile = window.innerWidth <= 900;
    const larguraBase = mobile ? 105 + depth * 95 : 132 + depth * 135;
    const tierClass = depth >= 0.78 ? "depth-near" : depth <= 0.44 ? "depth-far" : "depth-mid";

    const card = document.createElement("article");
    card.className = `cloud-card ${tierClass}`;
    card.style.width = `${Math.round(larguraBase)}px`;
    card.style.zIndex = String(Math.round(depth * 100));
    card.style.opacity = String((0.72 + depth * 0.28).toFixed(2));

    const thumb = obterCapaMemoria(mem);
    card.innerHTML = `
      <div class="cloud-card-frame">
        <img src="${thumb}" alt="${escapeHtml(mem.titulo)}" loading="lazy" />
      </div>
      <div class="cloud-card-year">${escapeHtml(String(mem.ano))}</div>
      <h3 class="cloud-card-title">${escapeHtml(mem.titulo)}</h3>
    `;

    card.addEventListener("click", () => abrirMemoriaPorIndice(idx));
    elCloudStage.appendChild(card);

    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const jitterX = (((idx * 73) % 100) / 100 - 0.5) * (0.65 / cols);
    const jitterY = (((idx * 41) % 100) / 100 - 0.5) * (0.65 / rows);

    const nx = 0.08 + ((col + 0.5) / cols) * 0.78 + jitterX;
    const ny = 0.1 + ((row + 0.5) / rows) * 0.72 + jitterY;

    const ang = ((idx * 137.5) * Math.PI) / 180;
    const speed = (0.000012 + depth * 0.000022) * (idx % 2 === 0 ? 1 : -1);

    cloudItems.push({
      el: card,
      depth,
      nx,
      ny,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.65,
      phaseX: idx * 1.17,
      phaseY: idx * 0.83
    });
  });

  renderizarFrameNuvem(0, 0);
}

function renderizarFrameNuvem(dt, tempo) {
  if (!elCloudStage || !cloudItems.length) return;
  const w = elCloudStage.clientWidth || window.innerWidth;
  const h = elCloudStage.clientHeight || window.innerHeight;
  const mobile = w <= 900;
  const maxParallaxX = mobile ? 55 : 115;
  const maxParallaxY = mobile ? 40 : 80;

  cloudMouseCurX += (cloudMouseTargetX - cloudMouseCurX) * 0.065;
  cloudMouseCurY += (cloudMouseTargetY - cloudMouseCurY) * 0.065;

  cloudItems.forEach((item) => {
    if (!a11yState.motion && dt > 0) {
      item.nx += item.vx * dt;
      item.ny += item.vy * dt;

      if (item.nx < -0.14) item.nx = 1.08;
      if (item.nx > 1.12) item.nx = -0.1;
      if (item.ny < -0.14) item.ny = 1.04;
      if (item.ny > 1.08) item.ny = -0.1;
    }

    const swayX = a11yState.motion ? 0 : Math.sin(tempo * 0.00055 + item.phaseX) * 14 * item.depth;
    const swayY = a11yState.motion ? 0 : Math.cos(tempo * 0.00048 + item.phaseY) * 11 * item.depth;

    const px =
      item.nx * (w - 140) +
      cloudMouseCurX * item.depth * maxParallaxX +
      swayX;
    const py =
      item.ny * (h - 170) +
      52 +
      cloudMouseCurY * item.depth * maxParallaxY +
      swayY;

    item.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  });
}

function iniciarAnimacaoNuvem() {
  if (cloudAtiva || !elCloudStage) return;
  if (!cloudItems.length && memorias.length) construirNuvem();
  cloudAtiva = true;
  let last = performance.now();

  const loop = (now) => {
    if (!cloudAtiva) return;
    const dt = Math.min(50, now - last);
    last = now;
    renderizarFrameNuvem(dt, now);
    cloudRaf = requestAnimationFrame(loop);
  };
  cloudRaf = requestAnimationFrame(loop);
}

function pararAnimacaoNuvem() {
  cloudAtiva = false;
  if (cloudRaf) {
    cancelAnimationFrame(cloudRaf);
    cloudRaf = null;
  }
}

if (elCloudStage) {
  elCloudStage.addEventListener(
    "mousemove",
    (e) => {
      const rect = elCloudStage.getBoundingClientRect();
      cloudMouseTargetX = -((e.clientX - rect.left) / rect.width - 0.5) * 2;
      cloudMouseTargetY = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
    },
    { passive: true }
  );

  elCloudStage.addEventListener(
    "touchmove",
    (e) => {
      if (!e.touches.length) return;
      const rect = elCloudStage.getBoundingClientRect();
      cloudMouseTargetX = -((e.touches[0].clientX - rect.left) / rect.width - 0.5) * 2;
      cloudMouseTargetY = -((e.touches[0].clientY - rect.top) / rect.height - 0.5) * 2;
    },
    { passive: true }
  );
}

// --- ÁLBUM (LIVRO EDITORIAL CRONOLÓGICO + PDF) ---
let albumPaginaAtual = 0;
let albumTotalPaginas = 0;

function embaralharDeterministico(lista, seedBase) {
  const arr = [...lista];
  let seed = seedBase;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const j = Math.floor((seed / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function extrairTrechosTexto(texto) {
  return String(texto || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((linha) => {
      const isQuote = linha.startsWith(">");
      const limpa = escapeHtml(isQuote ? linha.replace(/^>\s*/, "") : linha)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");
      return { html: limpa, isQuote };
    });
}

function atualizarPaginaAlbum() {
  if (!elAlbumBook) return;
  const paginas = elAlbumBook.querySelectorAll(".album-page");
  albumTotalPaginas = paginas.length;
  if (!albumTotalPaginas) {
    if (elAlbumCounter) elAlbumCounter.textContent = "Página 00 / 00";
    return;
  }
  albumPaginaAtual = Math.max(0, Math.min(albumPaginaAtual, albumTotalPaginas - 1));
  paginas.forEach((p, idx) => {
    p.classList.toggle("is-active", idx === albumPaginaAtual);
  });
  if (elAlbumCounter) {
    elAlbumCounter.textContent = `Página ${String(albumPaginaAtual + 1).padStart(2, "0")} / ${String(albumTotalPaginas).padStart(2, "0")}`;
  }
  if (elAlbumPrevBtn) elAlbumPrevBtn.disabled = albumPaginaAtual === 0;
  if (elAlbumNextBtn) elAlbumNextBtn.disabled = albumPaginaAtual >= albumTotalPaginas - 1;

  if (!a11yState.motion && typeof window.gsap !== "undefined") {
    const ativa = paginas[albumPaginaAtual];
    if (ativa) {
      window.gsap.fromTo(
        ativa.querySelectorAll(".album-photo, .album-snippet"),
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.42, stagger: 0.04, ease: "power2.out", clearProps: "transform" }
      );
    }
  }
}

function construirAlbum() {
  if (!elAlbumBook) return;
  elAlbumBook.innerHTML = "";
  albumPaginaAtual = 0;

  if (!memorias.length) {
    elAlbumBook.innerHTML = '<p class="album-empty">Nenhuma memória disponível para montar o álbum ainda.</p>';
    atualizarPaginaAlbum();
    return;
  }

  const ordenadas = [...memorias].sort((a, b) => Number(a.ano || 0) - Number(b.ano || 0));
  const spansFoto = [5, 7, 4, 6, 8, 5];
  const spansTexto = [4, 5, 6, 3, 4];

  ordenadas.forEach((mem, memIdx) => {
    const fotos = Array.isArray(mem.imagens) ? mem.imagens.slice(0, 6) : [];
    const trechos = extrairTrechosTexto(mem.texto).slice(0, 5);

    const blocos = [];
    fotos.forEach((src, fIdx) => {
      blocos.push({ tipo: "foto", src, index: fIdx + 1 });
    });
    trechos.forEach((t, tIdx) => {
      blocos.push({ tipo: "texto", html: t.html, isQuote: t.isQuote, index: tIdx });
    });

    // Intercala/distribui texto de forma orgânica entre as fotos
    const misturados = embaralharDeterministico(blocos, (memIdx + 1) * 137 + fotos.length * 19);

    const page = document.createElement("article");
    page.className = "album-page";

    const header = document.createElement("header");
    header.className = "album-page-header";
    header.innerHTML = `
      <div class="album-page-year">${escapeHtml(String(mem.ano || ""))}</div>
      <div class="album-page-title-wrap">
        <h2 class="album-page-title">${escapeHtml(mem.titulo)}</h2>
        <div class="album-page-meta">${escapeHtml(mem.lugar || "")}</div>
      </div>
    `;

    const canvas = document.createElement("div");
    canvas.className = "album-canvas";

    misturados.forEach((bloco, bIdx) => {
      if (bloco.tipo === "foto") {
        const fig = document.createElement("figure");
        fig.className = "album-photo";
        const span = misturados.length <= 2 ? 6 : spansFoto[(bIdx + memIdx) % spansFoto.length];
        fig.style.gridColumn = `span ${span}`;
        fig.innerHTML = `
          <img src="${bloco.src}" alt="${escapeHtml(mem.titulo)}" loading="lazy" />
          <figcaption>[${String(bloco.index).padStart(2, "0")}]</figcaption>
        `;
        canvas.appendChild(fig);
      } else {
        const div = document.createElement("div");
        const isSmall = !bloco.isQuote && bloco.html.length < 110 && bIdx % 2 === 1;
        div.className = `album-snippet${bloco.isQuote ? " is-quote" : isSmall ? " is-small" : ""}`;
        const span = bloco.isQuote ? 6 : spansTexto[(bIdx + memIdx) % spansTexto.length];
        div.style.gridColumn = `span ${span}`;
        div.innerHTML = bloco.html;
        canvas.appendChild(div);
      }
    });

    const footer = document.createElement("footer");
    footer.className = "album-page-footer";
    footer.innerHTML = `
      <span>Arquivo Pessoal</span>
      <span>${String(memIdx + 1).padStart(2, "0")} / ${String(ordenadas.length).padStart(2, "0")}</span>
    `;

    page.appendChild(header);
    page.appendChild(canvas);
    page.appendChild(footer);
    elAlbumBook.appendChild(page);
  });

  atualizarPaginaAlbum();
}

elAlbumPrevBtn?.addEventListener("click", () => {
  if (albumPaginaAtual > 0) {
    albumPaginaAtual--;
    atualizarPaginaAlbum();
  }
});

elAlbumNextBtn?.addEventListener("click", () => {
  if (albumPaginaAtual < albumTotalPaginas - 1) {
    albumPaginaAtual++;
    atualizarPaginaAlbum();
  }
});

elAlbumPrintBtn?.addEventListener("click", () => {
  window.print();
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
function obterLocaisMemoria(mem) {
  if (Array.isArray(mem.locais) && mem.locais.length) {
    return mem.locais
      .map((l) => ({
        nome: String(l?.nome || "").trim(),
        coords:
          Array.isArray(l?.coords) && l.coords.length === 2
            ? [Number(l.coords[0]), Number(l.coords[1])]
            : null
      }))
      .filter((l) => l.nome);
  }
  const nome = String(mem.lugar || "").trim();
  if (!nome) return [];
  return [
    {
      nome,
      coords:
        Array.isArray(mem.coords) && mem.coords.length === 2
          ? [Number(mem.coords[0]), Number(mem.coords[1])]
          : null
    }
  ];
}

function obterPontosMapa() {
  const porChave = new Map();
  memorias.forEach((mem, idx) => {
    obterLocaisMemoria(mem).forEach((loc) => {
      if (!Array.isArray(loc.coords) || loc.coords.length !== 2) return;
      const lat = Number(loc.coords[0]);
      const lng = Number(loc.coords[1]);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const chave = `${loc.nome}|${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (!porChave.has(chave)) {
        porChave.set(chave, {
          lugar: loc.nome,
          coords: [lat, lng],
          itens: []
        });
      }
      if (!porChave.get(chave).itens.some((it) => it.idx === idx)) {
        porChave.get(chave).itens.push({ mem, idx });
      }
    });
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
  let pendingSlug = "";
  let pendingEmail = "";

  elCreateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const slug = elCreateSlug.value.trim();
    const email = elCreateEmail.value.trim();
    const acceptedTerms = Boolean(elCreateTerms && elCreateTerms.checked);
    if (!slug || !email) return;

    if (!acceptedTerms) {
      elCreateFeedback.textContent = "Você precisa concordar com os Termos de Uso e Responsabilidade antes de criar seu arquivo.";
      elCreateFeedback.classList.remove("hidden");
      return;
    }

    if (!CREATE_SERVICE_URL) {
      elCreateFeedback.innerHTML = `O endereço <strong>arquivopessoal.de/${escapeHtml(slug)}</strong> e o envio de código para <strong>${escapeHtml(email)}</strong> funcionam na versão hospedada em <strong>arquivopessoal.de</strong> (Cloudflare + Resend). Nesta cópia estática do GitHub Pages, o servidor de contas não está ativo.`;
      elCreateFeedback.classList.remove("hidden");
      return;
    }

    const btn = document.getElementById("create-submit");
    if (btn) btn.disabled = true;

    try {
      const turnstileField = elCreateForm.querySelector('[name="cf-turnstile-response"]');
      const turnstileToken = turnstileField ? turnstileField.value : "";

      const res = await fetch(CREATE_SERVICE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, email, acceptedTerms: true, turnstileToken })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Não foi possível criar o arquivo.");

      pendingSlug = data.slug || slug;
      pendingEmail = email;
      elCreateFeedback.innerHTML = `Enviamos um código de 6 dígitos para <strong>${escapeHtml(email)}</strong>. Digite abaixo para confirmar e acessar <strong>arquivopessoal.de/${escapeHtml(pendingSlug)}</strong>.`;
      elCreateFeedback.classList.remove("hidden");
      if (elCreateOtpForm) {
        elCreateOtpForm.classList.remove("hidden");
        elCreateOtpCode?.focus();
      }
    } catch (err) {
      pendingSlug = "";
      pendingEmail = "";
      elCreateForm.reset();
      if (window.turnstile) {
        try { window.turnstile.reset(); } catch {}
      }
      if (elCreateOtpForm) elCreateOtpForm.classList.add("hidden");
      if (elCreateOtpFeedback) elCreateOtpFeedback.classList.add("hidden");
      elCreateFeedback.textContent = `Erro ao iniciar criação: ${err.message}. Os dados informados foram descartados e nenhuma conta foi criada.`;
      elCreateFeedback.classList.remove("hidden");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  if (elCreateOtpForm) {
    elCreateOtpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = (elCreateOtpCode?.value || "").trim();
      if (!code || !pendingSlug || !pendingEmail || !VERIFY_OTP_URL) return;

      const otpBtn = document.getElementById("create-otp-submit");
      if (otpBtn) otpBtn.disabled = true;

      try {
        const res = await fetch(VERIFY_OTP_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: pendingSlug, email: pendingEmail, code })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Código inválido ou expirado.");
        window.location.href = `/${encodeURIComponent(pendingSlug)}/editor`;
      } catch (err) {
        if (elCreateOtpFeedback) {
          elCreateOtpFeedback.textContent = err.message;
          elCreateOtpFeedback.classList.remove("hidden");
        }
      } finally {
        if (otpBtn) otpBtn.disabled = false;
      }
    });
  }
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
      if (tipo === "lugar") {
        return obterLocaisMemoria(mem).some((l) => l.nome === valor) || mem.lugar === valor;
      }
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

// --- MODAIS: DOAÇÃO E TERMOS ---
let valorSelecionadoDoacao = "10";

function abrirModalDoacao() {
  if (!elDonationModal) return;
  if (elPixCodeField) elPixCodeField.value = DONATION_CONFIG.pixCode;
  if (elCopyPixStatus) elCopyPixStatus.textContent = "";
  if (elPicpayNote) elPicpayNote.textContent = "";
  elDonationModal.classList.remove("hidden");
}

function fecharModalDoacao() {
  elDonationModal?.classList.add("hidden");
}

document.querySelectorAll(".open-donation-btn").forEach((btn) => {
  btn.addEventListener("click", abrirModalDoacao);
});
elCloseDonationModal?.addEventListener("click", fecharModalDoacao);
elDonationModal?.addEventListener("click", (e) => {
  if (e.target === elDonationModal) fecharModalDoacao();
});

document.querySelectorAll("#donation-values .value-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    valorSelecionadoDoacao = pill.dataset.value || "10";
    document.querySelectorAll("#donation-values .value-pill").forEach((p) => {
      p.classList.toggle("active", p === pill);
    });
    if (elPicpayDonateBtn) {
      elPicpayDonateBtn.textContent =
        valorSelecionadoDoacao === "outro"
          ? "Abrir link PicPay (Outro valor)"
          : `Abrir link PicPay (R$ ${valorSelecionadoDoacao})`;
    }
    if (elPicpayNote) elPicpayNote.textContent = "";
  });
});

if (elCopyPixBtn) {
  elCopyPixBtn.addEventListener("click", async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(DONATION_CONFIG.pixCode);
      } else if (elPixCodeField) {
        elPixCodeField.select();
        document.execCommand("copy");
      }
      if (elCopyPixStatus) elCopyPixStatus.textContent = "Código Pix copiado!";
    } catch {
      if (elPixCodeField) {
        elPixCodeField.select();
        if (elCopyPixStatus) elCopyPixStatus.textContent = "Selecione e copie o código acima.";
      }
    }
  });
}

if (elPicpayDonateBtn) {
  elPicpayDonateBtn.addEventListener("click", () => {
    const linkEspecifico = DONATION_CONFIG.picpayLinksPorValor[valorSelecionadoDoacao];
    const base = DONATION_CONFIG.picpayBaseUrl.replace(/\/+$/, "");
    let destino = linkEspecifico || "";
    if (!destino && base) {
      destino = valorSelecionadoDoacao === "outro" ? base : `${base}/${valorSelecionadoDoacao}`;
    }

    if (destino) {
      window.open(destino, "_blank", "noopener,noreferrer");
    } else if (elPicpayNote) {
      elPicpayNote.textContent =
        "O link do PicPay ainda será adicionado aqui — enquanto isso, você já pode doar usando o QR Code ou copiando o código Pix acima.";
    }
  });
}

function abrirModalTermos() {
  elTermsModal?.classList.remove("hidden");
}
function fecharModalTermos() {
  elTermsModal?.classList.add("hidden");
}

elOpenTermsBtn?.addEventListener("click", abrirModalTermos);
elCloseTermsModal?.addEventListener("click", fecharModalTermos);
elTermsModal?.addEventListener("click", (e) => {
  if (e.target === elTermsModal) fecharModalTermos();
});
elAcceptTermsModalBtn?.addEventListener("click", () => {
  if (elCreateTerms) elCreateTerms.checked = true;
  fecharModalTermos();
});

// --- AVISO DISCRETO DE PRIVACIDADE / COOKIES ---
if (elPrivacyNotice) {
  try {
    if (!localStorage.getItem("diario_privacidade_ok")) {
      elPrivacyNotice.classList.remove("hidden");
    }
  } catch {
    elPrivacyNotice.classList.remove("hidden");
  }

  elPrivacyNoticeClose?.addEventListener("click", () => {
    elPrivacyNotice.classList.add("hidden");
    try {
      localStorage.setItem("diario_privacidade_ok", "1");
    } catch {}
  });
}

// --- EVENTOS ---
elNextRandom.addEventListener("click", proximaAleatoria);
elYear.addEventListener("click", () => abrirFiltro("ano", memorias[memoriaAtualIndex].ano));
elCity.addEventListener("click", () => abrirFiltro("lugar", memorias[memoriaAtualIndex].lugar));

elPrevSlide.addEventListener("click", () => {
  const total = memorias[memoriaAtualIndex].imagens.length;
  slideAtual = (slideAtual - 1 + total) % total;
  atualizarSlideshow(-1);
});

elNextSlide.addEventListener("click", () => {
  const total = memorias[memoriaAtualIndex].imagens.length;
  slideAtual = (slideAtual + 1) % total;
  atualizarSlideshow(1);
});

// Controle por toque (swipe) no slideshow no mobile
if (elSlideshowContainer) {
  let touchStartX = 0;
  let touchStartY = 0;
  let touchDragging = false;

  elSlideshowContainer.addEventListener(
    "touchstart",
    (e) => {
      if (!e.touches.length) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchDragging = true;
    },
    { passive: true }
  );

  elSlideshowContainer.addEventListener(
    "touchmove",
    (e) => {
      if (!touchDragging || !e.touches.length || a11yState.motion) return;
      const total = memorias[memoriaAtualIndex]?.imagens?.length || 0;
      if (total <= 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        elImg.style.transition = "none";
        elImg.style.transform = `translateX(${dx * 0.35}px)`;
      }
    },
    { passive: true }
  );

  elSlideshowContainer.addEventListener(
    "touchend",
    (e) => {
      touchDragging = false;
      elImg.style.transition = "";
      elImg.style.transform = "";
      if (!e.changedTouches.length) return;
      const total = memorias[memoriaAtualIndex]?.imagens?.length || 0;
      if (total <= 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) elNextSlide.click();
        else elPrevSlide.click();
      }
    },
    { passive: true }
  );
}

elCloseDrawer.addEventListener("click", fecharFiltro);
elOverlay.addEventListener("click", (e) => {
  if (e.target === elOverlay) fecharFiltro();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    fecharFiltro();
    fecharMenuMobile();
    fecharModalDoacao();
    fecharModalTermos();
    elA11yPanel?.classList.add("hidden");
  }
  if (!elOverlay.classList.contains("hidden") || views.reader.classList.contains("hidden")) return;
  if (e.key === "ArrowRight" && memorias[memoriaAtualIndex]?.imagens.length > 1) elNextSlide.click();
  if (e.key === "ArrowLeft" && memorias[memoriaAtualIndex]?.imagens.length > 1) elPrevSlide.click();
});

carregarMemorias();
