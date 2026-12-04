from datetime import timedelta
from secrets import token_urlsafe


def test_gateway_auth_order_and_idempotent_retries(client, clock, monkeypatch):
    path = "/api/robots/CH2019/telemetry"
    timestamp = clock.now
    packet = {
        "sequence": 7,
        "observed_at": timestamp.isoformat(),
        "position": [-24.5, 15.8],
        "reading": {"battery_pct": 88, "signal_dbm": -66},
        "observation": {"kind": "oryx", "confidence": 0.81},
    }
    assert client.post(path, json=packet).status_code == 503
    token = token_urlsafe(24)
    monkeypatch.setenv("NAMIB_CH2019_TOKEN", token)
    monkeypatch.setenv("NAMIB_QRX16_TOKEN", token_urlsafe(24))
    headers = {"Authorization": f"Bearer {token}"}

    def send(**changes):
        return client.post(path, json=packet | changes, headers=headers)

    assert client.post(path, json=packet).status_code == 401
    assert client.post("/api/robots/QrX16/telemetry", json=packet, headers=headers).status_code == 401
    original = send()
    assert original.status_code == 202
    assert send().json() == original.json()
    assert send(sequence=6).status_code == 409
    assert send(sequence=8, observed_at=(timestamp - timedelta(seconds=1)).isoformat()).status_code == 409
    assert send(sequence=8, observed_at=(timestamp + timedelta(seconds=1)).isoformat()).status_code == 422
    assert send(sequence=8, observed_at=(timestamp - timedelta(minutes=5)).isoformat()).status_code == 422
    assert send(sequence=8, observation={"kind": "rockfall", "confidence": 4}).status_code == 422
    assert send(sequence=8, environment={"humidity_pct": 101}).status_code == 422
    assert send(sequence=8, observation={"kind": "sandstorm", "confidence": 0.76}).status_code == 202
    assert (
        send(
            sequence=9,
            observation={"kind": "sandstorm", "confidence": 0.84},
            environment={"wind_kmh": 53, "visibility_m": 12},
        ).status_code
        == 202
    )
    state = client.get("/api/robots/telemetry").json()
    assert [row["packet"]["sequence"] for row in state["history"]] == [9, 8, 7]
    assert [row["packet"]["sequence"] for row in state["observations"]] == [8, 7]
    assert state["devices"]["CH2019"]["packet"]["observation"]["kind"] == "sandstorm"
    assert state["devices"]["CH2019"]["packet"]["environment"]["visibility_m"] == 12
    assert client.get("/api/mission").json() is None
    assert client.get("/api/bodyhealth/sos").json() == []
