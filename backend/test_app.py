"""Local integration test using an isolated temporary SQLite database."""
import os
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import json
from pathlib import Path

from fastapi.testclient import TestClient

temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(temp.name) / "test.db").as_posix()
os.environ["OLLAMA_MODEL"] = ""
from main import app  # noqa: E402
from database import engine, SessionLocal
from models import User, LoginSession
from sqlalchemy import select

class Workflow(unittest.TestCase):
    def test_complete_workflow(self):
        with TestClient(app) as client:
            self.assertEqual(client.get("/health").json()["database"], "sqlite")
            products = client.get("/products").json()
            self.assertEqual(len(products), 6)
            p = products[0]
            self.assertEqual(client.get(f"/products/{p['id']}").json()["name"], p["name"])
            self.assertEqual(client.get("/products/9999").status_code, 404)
            self.assertEqual(client.get("/orders").status_code, 401)
            data = {"name":"Demo User","email":"demo@example.com","password":"demo-password-123"}
            registration = client.post("/auth/register", json=data)
            self.assertEqual(registration.status_code, 201, registration.text)
            token = registration.json()["access_token"]
            headers = {"Authorization":"Bearer " + token}
            self.assertEqual(client.post("/auth/register", json=data).status_code, 409)
            self.assertEqual(client.post("/auth/login", json={"email":data["email"],"password":"wrong"}).status_code, 401)
            self.assertEqual(client.get("/auth/me", headers=headers).json()["name"], data["name"])
            with SessionLocal() as db:
                stored = db.scalar(select(User))
                self.assertNotEqual(stored.password_hash, data["password"])
                self.assertNotEqual(db.scalar(select(LoginSession)).token_hash, token)
            order = client.post("/orders", headers=headers, json={"items":[{"product_id":p["id"],"quantity":2}]})
            self.assertEqual(order.status_code, 201, order.text)
            self.assertEqual(order.json()["total"], p["price"] * 2)
            self.assertEqual(len(client.get("/orders", headers=headers).json()), 1)
            ticket = client.post("/support/tickets",headers=headers,json={"subject":"Demo question","message":"A demonstration request for details."})
            self.assertEqual(ticket.status_code,201,ticket.text)
            self.assertEqual(len(client.get("/support/tickets", headers=headers).json()), 1)
            second = client.post("/auth/register", json={**data,"email":"second@example.com"}).json()
            other = {"Authorization":"Bearer " + second["access_token"]}
            self.assertEqual(client.get("/orders",headers=other).json(),[])
            self.assertEqual(client.get("/support/tickets",headers=other).json(),[])
            chat = client.post("/chat", json={"question":p["name"]+" features"}).json()
            self.assertEqual(chat["mode"],"catalogue")
            self.assertIn(p["name"],chat["answer"])
            self.assertIn("demo",chat["answer"].lower())
            # Test the optional LLM integration path with a mocked local service.
            # This checks request/response wiring, not real model inference.
            with patch.dict(os.environ, {"OLLAMA_MODEL":"mock-model"}):
                response = MagicMock()
                response.read.return_value = json.dumps({"message":{"content":"A local-model test answer."}}).encode()
                with patch("chatbot.urlopen") as mocked:
                    mocked.return_value.__enter__.return_value = response
                    model_answer = client.post("/chat", json={"question":"What is SoC?"}).json()
                    self.assertEqual(model_answer["mode"],"llm")
                    self.assertEqual(model_answer["answer"],"A local-model test answer.")
                with patch("chatbot.urlopen", side_effect=OSError("offline")):
                    offline_answer = client.post("/chat", json={"question":"What is SoC?"}).json()
                    self.assertEqual(offline_answer["mode"],"catalogue")
                    self.assertIn("unavailable",offline_answer["note"])
            self.assertEqual(client.get("/faqs").status_code,200)
            self.assertEqual(client.post("/auth/logout",headers=headers).status_code,200)
            self.assertEqual(client.get("/auth/me",headers=headers).status_code,401)
            login = client.post("/auth/login",json={"email":data["email"],"password":data["password"]})
            self.assertEqual(login.status_code,200)
    @classmethod
    def tearDownClass(cls):
        engine.dispose()
        temp.cleanup()

if __name__ == "__main__":
    unittest.main()
