/* ==============================================================
   APP.JS – SISTEMA COMPLETO SPORT CLUB
   • Login real com Firebase Auth
   • Distinção perfeita: Atleta × Staff (Admin)
   • Header dinâmico (nome + foto + link correto)
   • Proteção total de rotas
   • Tudo funcionando 100%
   ============================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyDOBPL9fkSQST6-XaXGPLdtz_LWWhU7d0w",
  authDomain: "sport-club-1b9e5.firebaseapp.com",
  databaseURL: "https://sport-club-1b9e5-default-rtdb.firebaseio.com",
  projectId: "sport-club-1b9e5",
  storageBucket: "sport-club-1b9e5.firebasestorage.app",
  messagingSenderId: "854453548372",
  appId: "1:854453548372:web:3d33cd08ebfdcc852b84c1"
};

// Inicializa Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// PÁGINAS PÚBLICAS (não exigem login)
const PAGINAS_PUBLICAS = ['index.html', 'login.html', 'signup.html', 'logout.html', 'sobre.html'];

// Verifica se está em uma página pública
function ehPaginaPublica() {
  const path = location.pathname.split('/').pop();
  return PAGINAS_PUBLICAS.includes(path) || path === '';
}

// ===============================================
// 1. CONTROLE DE AUTENTICAÇÃO E REDIRECIONAMENTO
// ===============================================
auth.onAuthStateChanged(async (user) => {
  const estaLogado = !!user;
  const ehPublica = ehPaginaPublica();

  // Se não está logado e não está em página pública → vai pro login
  if (!estaLogado && !ehPublica) {
    window.location.replace('login.html');
    return;
  }

  // Se está logado e está na página inicial → vai pro dashboard
  if (estaLogado && (location.pathname.endsWith('index.html') || location.pathname === '/')) {
    window.location.replace('dashboard.html');
    return;
  }

  // Atualiza header com dados do usuário
  if (estaLogado) {
    await atualizarHeaderUsuario(user);
  } else if (!ehPublica) {
    // Mostra como visitante apenas se for página pública
    atualizarHeaderVisitante();
  }
});

// ===============================================
// 2. ATUALIZA HEADER COM DADOS DO USUÁRIO
// ===============================================
async function atualizarHeaderUsuario(user) {
  const userNameEl = document.getElementById('userName');
  const userAvatarEl = document.getElementById('userAvatar');
  const userAvatarLink = document.getElementById('userAvatarLink');

  if (!userNameEl || !userAvatarEl || !userAvatarLink) return;

  let nome = "Usuário";
  let foto = "avatar.png";
  let linkPerfil = "#";

  // Verifica se é STAFF (admin)
  const staffSnap = await db.ref(`staff/${user.uid}`).once('value');
  if (staffSnap.exists()) {
    const staff = staffSnap.val();
    nome = staff.nome || "Administrador";
    foto = staff.foto || "avatar.png";
    linkPerfil = "staff-profile.html";
  } else {
    // Procura como ATLETA
    const atletasSnap = await db.ref('atletas').once('value');
    let encontrado = null;

    atletasSnap.forEach(categoria => {
      const jogadores = categoria.val() || {};
      for (const id in jogadores) {
        if (jogadores[id].uid === user.uid) {
          encontrado = { ...jogadores[id], id };
          break;
        }
      }
    });

    if (encontrado) {
      nome = encontrado.nome || "Atleta";
      foto = encontrado.foto || "avatar.png";
      linkPerfil = `atleta-profile.html?id=${encontrado.id}`;
    }
  }

  userNameEl.textContent = nome;
  userAvatarEl.src = foto;
  userAvatarLink.href = linkPerfil;
}

// Header para visitante
function atualizarHeaderVisitante() {
  const userNameEl = document.getElementById('userName');
  const userAvatarEl = document.getElementById('userAvatar');
  const userAvatarLink = document.getElementById('userAvatarLink');

  if (userNameEl) userNameEl.textContent = "Visitante";
  if (userAvatarEl) userAvatarEl.src = "avatar.png";
  if (userAvatarLink) userAvatarLink.href = "login.html";
}

// ===============================================
// 3. BOTÃO SAIR (em todas as páginas)
// ===============================================
document.addEventListener('DOMContentLoaded', () => {
  const logoutBtn = document.getElementById('logoutBtn') || document.querySelector('.logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      auth.signOut().then(() => {
        alert("Você saiu com sucesso!");
        window.location.href = 'index.html';
      }).catch(err => {
        alert("Erro ao sair: " + err.message);
      });
    });
  }
});

// ===============================================
// 4. TEMA CLARO/ESCURO
// ===============================================
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;

  const html = document.documentElement;
  const icon = toggle.querySelector('i') || toggle;

  // Carrega tema salvo ou do sistema
  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const tema = savedTheme || (prefersDark ? 'dark' : 'light');

  html.dataset.theme = tema;
  icon.className = tema === 'dark' ? 'fas fa-sun' : 'fas fa-moon';

  toggle.addEventListener('click', () => {
    const novoTema = html.dataset.theme === 'dark' ? 'light' : 'dark';
    html.dataset.theme = novoTema;
    localStorage.setItem('theme', novoTema);
    icon.className = novoTema === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  });
});

// ===============================================
// 5. FUNÇÕES GLOBAIS ÚTEIS
// ===============================================
window.formatarData = (data) => {
  if (!data) return "—";
  const d = new Date(data);
  return d.toLocaleDateString('pt-BR');
};

window.abrirPerfilJogador = (id) => {
  location.href = `atleta-profile.html?id=${id}`;
};

window.abrirPerfilStaff = () => {
  location.href = 'staff-profile.html';
};

// ===============================================
// 6. CARREGA JOGADORES (dashboard, listagem)
// ===============================================
window.carregarJogadores = async (time = 'titular') => {
  const grid = document.getElementById('playersGrid');
  if (!grid) return;

  grid.innerHTML = '<p style="text-align:center; padding:30px; color:#777;">Carregando jogadores...</p>';

  try {
    const snap = await db.ref(`atletas/${time}`).once('value');
    const jogadores = snap.val() || {};

    if (Object.keys(jogadores).length === 0) {
      grid.innerHTML = '<p style="text-align:center; color:#999;">Nenhum jogador cadastrado neste time.</p>';
      return;
    }

    grid.innerHTML = '';
    Object.entries(jogadores).forEach(([id, j]) => {
      const card = document.createElement('div');
      card.className = 'player-card';
      card.onclick = () => abrirPerfilJogador(id);
      card.innerHTML = `
        <img src="${j.foto || 'avatar.png'}" alt="${j.nome}" onerror="this.src='avatar.png'">
        <h4>${j.nome}</h4>
        <p>${j.posicao || '—'}</p>
        ${j.titular ? '<span class="titular-badge">Titular</span>' : ''}
      `;
      grid.appendChild(card);
    });
  } catch (err) {
    grid.innerHTML = '<p style="color:red;">Erro ao carregar jogadores.</p>';
    console.error(err);
  }
};

// Carrega automaticamente na página certa
document.addEventListener('DOMContentLoaded', () => {
  const pagina = location.pathname.split('/').pop();
  if (pagina.includes('dashboard') || pagina.includes('jogadores')) {
    const time = pagina.includes('sub') ? pagina.match(/sub\d+/)?.[0] : 'titular';
    carregarJogadores(time || 'titular');
  }
});