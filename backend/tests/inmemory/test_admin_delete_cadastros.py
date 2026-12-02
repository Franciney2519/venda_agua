"""Admin deletes customers and products; drivers cannot, and a customer on an open route is protected."""
from test_mf_troca_viagem import _auth, _day, _trip


def test_admin_deletes_product(c):
    A, D = _auth(c)
    prod = c.post("/api/products", json={"name": "Agua Del", "brand": "Agua Del", "quantity": 5}, headers=A).json()
    assert c.delete(f"/api/products/{prod['id']}", headers=D).status_code == 403
    assert c.delete(f"/api/products/{prod['id']}", headers=A).status_code == 200
    assert all(p["id"] != prod["id"] for p in c.get("/api/products", headers=A).json())
    assert c.delete(f"/api/products/{prod['id']}", headers=A).status_code == 404
    # The name is free again after the delete.
    assert c.post("/api/products", json={"name": "Agua Del", "brand": "Agua Del"}, headers=A).status_code == 200
    assert any(a["action"] == "produto_excluido" for a in c.get("/api/activity", headers=A).json())


def test_admin_deletes_customer_unless_on_open_route(c):
    A, D = _auth(c)
    cust = c.post("/api/customers", json={"name": "Cliente Del", "brands": [{"brand": "Agua A", "price": 8}]}, headers=A).json()
    assert c.delete(f"/api/customers/{cust['id']}", headers=D).status_code == 403
    v, rota = _trip(c, D, _day(60), carga=10)
    url = f"/api/viagens/{v['id']}/rotas/{rota['id']}/clientes"
    assert c.post(url, json={"id": cust["id"], "name": cust["name"], "brand": "Agua A", "quantity": 1}, headers=D).status_code == 200
    r = c.delete(f"/api/customers/{cust['id']}", headers=A)
    assert r.status_code == 409 and v["codigo_viagem"] in r.json()["detail"]
    assert c.delete(f"{url}/{cust['id']}", headers=D).status_code == 200
    assert c.delete(f"/api/customers/{cust['id']}", headers=A).status_code == 200
    assert all(x["id"] != cust["id"] for x in c.get("/api/customers", headers=A).json())
    assert c.delete(f"/api/customers/{cust['id']}", headers=A).status_code == 404
