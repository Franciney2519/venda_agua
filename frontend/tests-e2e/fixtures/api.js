// Mock da API do app (fixtures/api.js)
//
// Os agentes de teste rodam o frontend real contra esta API falsa, servida
// por interceptação de rede do Playwright. Nenhuma requisição sai do
// navegador e nenhum dado real é tocado. Para rodar contra o backend de
// verdade, suba o backend e execute com E2E_REAL_API=1 (sem mocks).
//
// Uso:
//   const { mockApi, loginAs } = require('../fixtures/api');
//   await mockApi(page, { role: 'driver' });
//   await loginAs(page, 'driver');
//
// Perfis:
//   - 'driver': João Entregador — abre o app mobile do entregador.
//   - 'admin': Diane Admin — abre o painel administrativo.

// O app usa a data de Manaus (America/Boa_Vista); o mock precisa da mesma,
// senão perto da meia-noite a rota "de hoje" cai em outro dia e some da tela.
const todayISO = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Boa_Vista', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
};

const USERS = {
  driver: { id: 'u-driver', name: 'João Entregador', email: 'joao@diane.local', role: 'driver', roles: ['driver'], active: true },
  admin: { id: 'u-admin', name: 'Diane Admin', email: 'diane@diane.local', role: 'admin', roles: ['admin', 'driver'], active: true },
};

const CUSTOMERS = [
  { id: 'c1', name: 'Adriano Jorge', code: '0047', address: 'Rua das Flores, 123 - Centro', phone: '5592999990001', payment_type: 'prazo', cep: '69005-000', lat: null, lng: null, brands: [{ brand: 'Minalar', price: 5.25, price_full: 28 }] },
  { id: 'c2', name: 'Maria Silva', code: '0048', address: 'Av. Brasil, 456 - São José', phone: '5592999990002', payment_type: 'normal', cep: '69020-000', lat: null, lng: null, brands: [{ brand: 'Água Boa', price: 6.0, price_full: 30 }] },
  { id: 'c3', name: 'João Pereira', code: '0049', address: 'Rua X, 789 - Compensa', phone: '', payment_type: 'normal', cep: '', lat: null, lng: null, brands: [{ brand: 'Minalar', price: 5.5 }] },
];

const BRANDS = [
  { id: 'b1', name: 'Minalar', code: 'M01', active: true },
  { id: 'b2', name: 'Água Boa', code: 'A01', active: true },
];

function initialViagens() {
  return [{
    id: 'v1', numero: 12, turno: 1, date: todayISO(), status: 'planejada',
    carga_total: 40,
    carga_items: [{ brand: 'Minalar', quantity: 30 }, { brand: 'Água Boa', quantity: 10 }],
    rotas: [{
      id: 'r1', numero: 1, clientes: [
        { id: 'c1', name: 'Adriano Jorge', brand: 'Minalar', sale_type: 'exchange', quantity: 2, status: 'pendente', notes: '' },
        { id: 'c2', name: 'Maria Silva', brand: 'Água Boa', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
      ],
    }],
  }];
}

function dashboardFixture() {
  return {
    revenue: 1250.5, expenses: 320.0, revenue_month: 1250.5,
    deliveries: [], deliveries_total: 2, deliveries_done: 2,
    today: [
      { id: 'e0', customer: 'Adriano Jorge', driver: 'João Entregador', items: [{ brand: 'Minalar', quantity: 2 }], total: 10.5, created_at: new Date().toISOString() },
    ],
    products: [
      { id: 'p1', name: 'Minalar 20L', brand: 'Minalar', quantity: 30, minimum: 10, cost_price: 3.0 },
      { id: 'p2', name: 'Água Boa 20L', brand: 'Água Boa', quantity: 10, minimum: 5, cost_price: 3.5 },
    ],
    expenses_list: [],
  };
}

async function mockApi(page, { role = 'driver', viagens, entries, customers, closedDates = [] } = {}) {
  const user = USERS[role];
  const state = { viagens: viagens || initialViagens(), entries: entries || [], entrySeq: 100 };

  const json = (data, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(data) });

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/\/api\/?/, '/');
    const method = req.method();
    const body = (() => { try { return JSON.parse(req.postData() || '{}'); } catch { return {}; } })();

    // --- auth ---
    if (method === 'POST' && path === '/auth/login') return route.fulfill(json({ token: 'token-teste', ...user }));
    if (method === 'GET' && path === '/auth/me') return route.fulfill(json(user));
    if (method === 'POST' && path === '/auth/signup') return route.fulfill(json({ ok: true }));
    if (method === 'POST' && path === '/auth/switch-role') {
      const next = USERS[body.role] || user;
      return route.fulfill(json({ token: 'token-teste', ...next }));
    }

    // --- leituras gerais ---
    if (method === 'GET' && path === '/dashboard') return route.fulfill(json(dashboardFixture()));
    if (method === 'GET' && path === '/customers') return route.fulfill(json(customers || CUSTOMERS));
    if (method === 'GET' && path === '/notifications') return route.fulfill(json({ pending_users: 0, pending_expenses: 0, total: 0 }));
    if (method === 'GET' && path === '/brands') return route.fulfill(json(BRANDS));
    if (method === 'GET' && path === '/settings/deposito') return route.fulfill(json({ cep: '', lat: null, lng: null, label: 'Base Central' }));
    if (method === 'GET' && path === '/expenses') return route.fulfill(json([]));
    if (method === 'GET' && path === '/daily-closing/status') return route.fulfill(json({ closed: closedDates.includes(url.searchParams.get('date')) }));
    if (method === 'GET' && path === '/mf-pendentes') return route.fulfill(json([]));
    if (method === 'GET' && path === '/finance/summary') return route.fulfill(json({ received_today: 0, expenses_today: 0, balance: 0, comp_pending: 0, comp_received: 0 }));
    if (method === 'GET' && path === '/daily-entries') return route.fulfill(json(state.entries));

    // --- viagens / rotas ---
    if (method === 'GET' && path === '/viagens') {
      // Igual ao backend: filtra por data e/ou status quando pedidos.
      let list = state.viagens;
      const qDate = url.searchParams.get('date'), qStatus = url.searchParams.get('status');
      if (qDate) list = list.filter((v) => v.date === qDate);
      if (qStatus) list = list.filter((v) => v.status === qStatus);
      return route.fulfill(json({ viagens: list }));
    }
    if (method === 'POST' && path === '/viagens') {
      const v = { id: `v${Date.now()}`, numero: state.viagens.length + 1, turno: body.turno || 1, date: body.date || todayISO(), status: 'planejada', carga_total: body.carga_total ?? null, carga_items: body.carga_items || [], rotas: [] };
      state.viagens.push(v);
      return route.fulfill(json(v));
    }
    const iniciar = path.match(/^\/viagens\/([^/]+)\/iniciar$/);
    if (method === 'POST' && iniciar) {
      const v = state.viagens.find((x) => x.id === iniciar[1]);
      if (v) v.status = 'execucao';
      return route.fulfill(json(v || {}));
    }
    const finalizar = path.match(/^\/viagens\/([^/]+)\/finalizar$/);
    if (method === 'POST' && finalizar) {
      const v = state.viagens.find((x) => x.id === finalizar[1]);
      if (v) v.status = 'finalizada';
      return route.fulfill(json(v || {}));
    }
    const rotaCliente = path.match(/^\/viagens\/([^/]+)\/rotas\/([^/]+)\/clientes\/([^/]+)$/);
    if (method === 'PATCH' && rotaCliente) {
      const [, vid, rid, cid] = rotaCliente;
      const v = state.viagens.find((x) => x.id === vid);
      const r = v?.rotas?.find((x) => x.id === rid);
      const c = r?.clientes?.find((x) => x.id === cid);
      if (c) Object.assign(c, body);
      return route.fulfill(json(c || {}));
    }
const addCliente = path.match(/^\/viagens\/([^/]+)\/rotas\/([^/]+)\/clientes$/);
    if (method === 'POST' && addCliente) {
      const v = state.viagens.find((x) => x.id === addCliente[1]);
      const r = v?.rotas?.find((x) => x.id === addCliente[2]);
      if (r && !r.clientes.some((c) => c.id === body.id)) r.clientes.push({ status: 'pendente', quantity: 1, ...body });
      return route.fulfill(json(v || {}));
    }
    const addRota = path.match(/^\/viagens\/([^/]+)\/rotas$/);
    if (method === 'POST' && addRota) {
      const v = state.viagens.find((x) => x.id === addRota[1]);
      if (v) v.rotas.push({ id: `r${Date.now()}`, numero: v.rotas.length + 1, clientes: body.clientes || [] });
      return route.fulfill(json(v || { rotas: [] }));
    }
    if (method === 'POST' && /\/ordem$/.test(path)) return route.fulfill(json({ ok: true }));
    if (method === 'POST' && /\/mf-troca$/.test(path)) return route.fulfill(json({ ok: true }));

    // --- lançamento de entrega ---
    if (method === 'POST' && path === '/daily-entries') {
      const total = (body.items || []).reduce((s, it) => s + ((it.quantity || 0) + (body.mf_plan === 'swap' ? (it.mf_quantity || 0) : 0)) * (it.price || 0), 0);
      const entry = {
        id: `e${Date.now()}`, entry_number: ++state.entrySeq,
        customer: body.customer, driver: body.driver, date: body.date,
        items: body.items || [], total, pix_value: body.pix_value || 0,
        cash_value: body.cash_value || 0, comp_value: body.comp_value || 0,
        comp_days: body.comp_days, mf_plan: body.mf_plan, mf_date: body.mf_date,
        signature: body.signature || null, signature_name: body.signature_name || null,
        viagem_id: body.viagem_id, rota_id: body.rota_id,
        billed_quantity: (body.items || []).reduce((s2, it) => s2 + (it.quantity || 0), 0),
        created_at: new Date().toISOString(), warnings: [],
      };
      state.entries.unshift(entry);
      return route.fulfill(json(entry));
    }
    if (method === 'DELETE' && path.startsWith('/daily-entries/')) {
      const id = path.split('/').pop();
      state.entries = state.entries.filter((e) => e.id !== id);
      return route.fulfill(json({ ok: true }));
    }
    if (method === 'PATCH' && path.startsWith('/daily-entries/')) return route.fulfill(json({ ok: true }));

    // --- resto: resposta vazia para não quebrar telas que leem outros endpoints ---
    return route.fulfill(json(method === 'GET' ? [] : { ok: true }));
  });

  return { user, state };
}

// Preenche o login e aguarda o app carregar (admin ou entregador).
async function loginAs(page, role = 'driver') {
  const user = USERS[role];
  await page.goto('/');
  await page.getByTestId('login-email-input').fill(user.email);
  await page.getByTestId('login-password-input').fill('senha123');
  await page.getByTestId('login-submit-button').click();
  if (role === 'driver') {
    await page.getByTestId('mobile-driver-app').waitFor({ timeout: 15000 });
  } else {
    await page.getByTestId('logout-button').waitFor({ timeout: 15000 });
  }
  return user;
}

module.exports = { mockApi, loginAs, USERS, CUSTOMERS, todayISO };
