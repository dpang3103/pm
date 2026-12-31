def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_serves_static_page(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "Test page" in response.text
