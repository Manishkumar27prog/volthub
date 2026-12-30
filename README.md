# VoltHub

A full-stack battery catalogue where visitors can compare up to three products, ask about their features, and sign in to place a demo order or open a support ticket.

**React · Vite · FastAPI · SQLAlchemy · PostgreSQL · Optional local inference with Ollama**

![VoltHub homepage with links to the catalogue and support assistant](docs/screenshots/home.png)

[Run locally](#run-locally) · [API](#api) · [Tests](#tests) · [Mobile preview](docs/screenshots/mobile.png)

## Try the customer journey

1. Search for **VoltMove** or filter by product family. Open a product to review features and warranty information.
2. Select **Compare** on two or three cards, then open the comparison table.
3. Create a demo account, add a product to the cart, and place a simulated order. Check **My account** for the item quantities and total.
4. Ask the assistant “What are the features of VoltGo 20?” or open a support ticket. Sign in again to see saved orders and tickets.

![Side-by-side comparison of VoltGo 20 and VoltMove 45](docs/screenshots/compare.png)

## How it works

| Component | Responsibility |
| --- | --- |
| [React interface](frontend/src/App.jsx) | Renders the catalogue, mobile navigation, comparison table, cart and account pages. |
| [API client](frontend/src/api.js) | Sends JSON requests and attaches a bearer token for signed-in actions. |
| [FastAPI backend](backend/main.py) | Validates requests, scopes records to the signed-in user and calculates order totals using database prices. |
| [SQLAlchemy models](backend/models.py) | Store product details, users, sessions, orders, line items and tickets. Each order item records the product name and price at checkout. |
| [Support assistant](backend/chatbot.py) | Answers from product records and FAQs, with optional local language model support. |

Passwords are hashed with Argon2. The backend stores a hash of each session token and checks its eight-hour expiry. Signing out revokes the session. The browser keeps the token and cart in memory, so a page refresh clears both. Orders and support tickets persist in the database.

## Support assistant

The default assistant uses catalogue matching and FAQ rules. It displays the source and labels each response **Catalogue answer (no LLM)**. For optional generative answers, set `OLLAMA_MODEL` in `backend/.env` to the name of a model already installed in a running local Ollama instance. Restart FastAPI after changing the file.

The backend sends the question, demo catalogue and FAQs to `http://127.0.0.1:11434/api/chat`. If the model is unavailable, the application falls back to catalogue answers. No cloud API key is required.

![Support page showing the assistant answering a product question in catalogue mode](docs/screenshots/support.png)

## Run locally

These commands use Windows PowerShell. The project uses Python 3.12 or 3.13 and Node.js 24 with npm. SQLite works out of the box. PostgreSQL is optional for local development.

### 1. Clone and prepare the backend

```powershell
git clone https://github.com/Manishkumar27prog/volthub.git
Set-Location volthub
python -m venv backend/venv
.\backend\venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

### 2. Choose a database

**SQLite** — On a fresh clone, skip to step 3. The application creates a local demo database at startup.

**PostgreSQL** — Create an empty database called `volthub_complete` in pgAdmin. From the repository root, run the following command once.

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` with your local database credentials. Keep this file private. An existing `DATABASE_URL` environment variable takes precedence over these settings. The application creates tables and seeds six fictional products when the product table is empty.

### 3. Start the API

```powershell
Set-Location backend
.\venv\Scripts\python.exe -m uvicorn main:app --reload
```

Check [database health](http://127.0.0.1:8000/health) for the active database type and open [interactive API documentation](http://127.0.0.1:8000/docs).

### 4. Start the frontend

Open a second terminal in the repository root.

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open [VoltHub](http://127.0.0.1:5173) with both servers running.

## API

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/health`, `/products`, `/products/{product_id}`, `/faqs` | Public |
| POST | `/chat`, `/auth/register`, `/auth/login` | Public |
| GET | `/auth/me`, `/orders`, `/support/tickets` | Signed-in user |
| POST | `/orders`, `/support/tickets` | Signed-in user |
| POST | `/auth/logout` | Revokes the supplied session token |

## Tests

From the repository root, run the API integration test and frontend build.

```powershell
Push-Location backend
.\venv\Scripts\python.exe -m unittest test_app -v
Pop-Location
Push-Location frontend
npm run build
Pop-Location
```

The [integration test](backend/test_app.py) uses an isolated SQLite database. It checks account registration, login and logout, order totals, separation of customer records, tickets and chatbot fallback. A mock verifies the Ollama request and response path. Live model inference and PostgreSQL require separate checks.

## Scope

VoltHub is an independent portfolio prototype. Products, prices and warranties are fictional. Checkout collects no payment and triggers no shipping. Support tickets remain in the local database. The app is intended for local demonstrations with test data.

Future improvements include database migrations, a support staff dashboard, and automated tests against PostgreSQL.
