# Testes — Distribuidora Diane

## Testes automatizados do frontend (agentes de teste)

Ficam em `frontend/tests-e2e/` (Playwright) e rodam o app de verdade no
navegador, contra uma API mockada — sem tocar em dados reais. Cobrem:

1. **Boot e telas principais** (`tests/smoke.spec.js`): o app sobe, o login
   renderiza e as telas principais (painel admin e app mobile do entregador)
   carregam sem erro de JavaScript.
2. **Fluxos do cliente final** (`tests/fluxo-cliente.spec.js`): a entrega na
   porta — iniciar a rota, lançar a entrega (quantidade → pagamento →
   assinatura do cliente no celular), concluir e emitir o comprovante em PDF.
3. **Layout responsivo** (`tests/responsivo.spec.js`): sem rolagem horizontal
   em celular pequeno (360px), tablet (768px) e desktop (1280px), com prints
   salvos em `frontend/tests-e2e/test-results/screenshots/`.
4. **Rota anterior aberta** (`tests/rota-anterior.spec.js`): continuar no dia
   seguinte os lançamentos de uma rota que ficou em execução (lançamento na
   data da rota), concluir com aviso de quem ficou sem lançamento, dia
   anterior fechado e layout nos três tamanhos.
5. **Busca de cliente da rota** (`tests/busca-cliente.spec.js`): focar no
   campo "Buscar cliente para adicionar à rota" (mesmo vazio) lista os
   clientes fora da rota, tocar adiciona e abre o lançamento, digitar filtra,
   ESC/toque fora fecham, layout nos três tamanhos.

```bash
cd frontend
npm run test:e2e          # roda tudo (sobe o app em modo dev sozinho)
# ou, dentro de frontend/tests-e2e:
npm install               # só na primeira vez
npm test
npm run test:smoke
npm run test:fluxo
npm run test:responsivo
```

Detalhes (API mockada, como rodar contra o backend real, relatório HTML):
ver `frontend/tests-e2e/README.md`.

## Testes do backend

```bash
cd backend
pytest tests
```

Cobrem as regras de negócio da API (lançamentos, estoque, margem,
assinatura, ordens de serviço). Precisam de um MongoDB acessível — ver
`backend/tests/` e `backend/pytest.ini`.
