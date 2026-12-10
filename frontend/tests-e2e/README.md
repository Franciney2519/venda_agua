# Agentes de teste — app Distribuidora Diane

Testes automatizados de ponta a ponta (Playwright) que rodam o app de verdade
no navegador e verificam os fluxos do cliente final e o layout em celular,
tablet e desktop. Ficam no repositório para rodar de novo após cada mudança.

## O que cada agente verifica

| Arquivo | O que testa |
| --- | --- |
| `tests/smoke.spec.js` | O app sobe e as telas principais carregam sem erro de JavaScript: login, painel admin (Visão geral, Clientes, Estoque, Financeiro) e app mobile do entregador com as abas. |
| `tests/fluxo-cliente.spec.js` | O fluxo do cliente final na entrega: iniciar a rota, lançar a entrega (quantidade → pagamento Pix → assinatura do cliente no celular), concluir e emitir o comprovante em PDF. Também verifica que sem assinatura a entrega não conclui. |
| `tests/responsivo.spec.js` | Layout em 360px (celular pequeno), 768px (tablet) e 1280px (desktop): sem rolagem horizontal nas telas principais (login, app do entregador, painel admin) e prints salvos em `test-results/screenshots/` para revisão visual. |

## Como rodar

```bash
cd frontend/tests-e2e
npm install        # só na primeira vez (usa o Chromium já instalado; não baixa navegador)
npm test           # roda tudo
npm run test:smoke
npm run test:fluxo
npm run test:responsivo
```

O `playwright.config.js` sobe sozinho o app em modo dev (`npm start` na pasta
`frontend`, porta 3000). Se já houver um dev server rodando, ele reaproveita.

## API mockada (padrão)

Por padrão os testes **não tocam em nenhum backend nem em dados reais**: as
respostas da API são mockadas em `fixtures/api.js` (login, clientes, rotas,
lançamentos). Para rodar contra o backend de verdade, suba o backend e rode
com `E2E_REAL_API=1` — nesse modo os mocks não são instalados e é preciso
existir um usuário entregador/admin válido no banco.

## Resultado

- Resumo no terminal; relatório HTML em `test-results/html/` (`npx playwright show-report`).
- Prints do teste responsivo em `test-results/screenshots/`.
- Em falha, o Playwright guarda trace e print em `test-results/artifacts/`.

## Requisitos

- Node 18+ e o Chromium do Playwright instalado (`npx playwright install chromium`
  baixa, se necessário). O `package.json` usa `@playwright/test@1.65.2`; se o
  Chromium em cache for de outra versão, rode `npx playwright install chromium`.
