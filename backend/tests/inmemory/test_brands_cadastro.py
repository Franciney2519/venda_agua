"""Cadastro de Produto: criar marca (código 0007 / Minalar), nome e código
únicos, custo não negativo. O botão "Adicionar" da tela depende do POST
/brands — sem ele não havia como inserir um cadastro novo."""
from conftest import Checker


def test_brands_cadastro(c):
    check = Checker()
    A = {"Authorization": "Bearer " + c.post("/api/auth/login", json={"email": "admin@t.com", "password": "admin123"}).json()["token"]}

    r = c.post("/api/brands", json={"name": "Minalar", "code": "0007", "category": "Retornável", "cost_price": 5.0, "active": True}, headers=A)
    check("criar marca Minalar 0007", r.status_code, 200)
    created = r.json()
    check("código salvo", created.get("code"), "0007")
    check("marca aparece na lista", any(b["name"] == "Minalar" for b in c.get("/api/brands", headers=A).json()), True)

    r = c.post("/api/brands", json={"name": "minalar", "code": "0008", "cost_price": 5.0}, headers=A)
    check("nome duplicado (mesmo com caixa diferente) é recusado", r.status_code, 409)
    r = c.post("/api/brands", json={"name": "Outra Marca", "code": "0007", "cost_price": 5.0}, headers=A)
    check("código duplicado é recusado", r.status_code, 409)
    r = c.post("/api/brands", json={"name": "Marca Sem Nome", "code": "0009", "cost_price": -1.0}, headers=A)
    check("custo negativo é recusado", r.status_code, 400)
    r = c.post("/api/brands", json={"name": "   ", "code": "0010"}, headers=A)
    check("nome vazio é recusado", r.status_code, 400)

    check.assert_ok()
