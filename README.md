# VoltHub — AI-enabled energy product catalogue

An independent portfolio MVP inspired by common energy-company website and customer service requirements. This is not Clean Electric's production website. All catalogue products, prices, warranties and orders are fictional demonstrations.

## What's included

- Mobile-friendly navigation, desktop layout and product cards.
- Catalogue search, category filters, product details and comparison of up to three models.
- React demo cart and authenticated demo order placement; totals calculated on the backend.
- Login, registration and logout. Passwords are hashed using Argon2 via pwdlib; opaque session tokens are hashed in the database and expire after 8 hours.
- Customer account with order history and support tickets; each account sees only its own records.
- Public FAQ and product-support assistant. With a configured local Ollama model it calls an LLM; otherwise it answers from the catalogue and FAQ rules and labels the response as a non-LLM answer.
- FastAPI REST API, Swagger documentation, SQLAlchemy and PostgreSQL support, with a SQLite fallback for quick local tests.

No real payments, actual shipping, battery hardware control, live company integration, admin workflow or production deployment.

## Windows + VS Code: run the project

**Keep your existing VoltHub folder as a backup.** Extract this ZIP into your user folder so you have:

    C:\Users\dukka\VoltHub_Complete\backend
    C:\Users\dukka\VoltHub_Complete\frontend

In VS Code choose File → Open Folder and open VoltHub_Complete (not just frontend or backend). Stop your previous project's servers with Ctrl+C in their own terminals so ports 8000 and 5173 are free.

### 1. Set up PostgreSQL

In pgAdmin, right-click Databases → Create → Database, and create an empty database named **volthub_complete** with owner postgres. A new database avoids conflicts with the earlier four-column demonstration table. Do not delete your old database.

Create the backend configuration in a VS Code PowerShell terminal:

    cd "$HOME\VoltHub_Complete\backend"
    Copy-Item .env.example .env

Open backend/.env in VS Code and replace the database password placeholder with your own PostgreSQL password. Keep the actual .env private; the .gitignore excludes it. If you used a different port or user, update the matching settings. Do not enter a password in chat.

For a zero-configuration smoke run, leave .env absent and the app will use a local SQLite demonstration database. PostgreSQL is the intended database for your setup.

### 2. Start backend (first terminal)

    cd "$HOME\VoltHub_Complete\backend"
    python -m venv venv
    .\venv\Scripts\python.exe -m pip install -r requirements.txt
    .\venv\Scripts\python.exe -m uvicorn main:app --reload

Open in your browser:

- http://127.0.0.1:8000/health — the database should say postgresql when .env is configured.
- http://127.0.0.1:8000/docs — API documentation.
- http://127.0.0.1:8000/products — six fictional catalogue products.

The tables and demo records are created at application startup on a fresh database.

### 3. Start frontend (second terminal)

    cd "$HOME\VoltHub_Complete\frontend"
    npm ci
    npm run dev

Open http://127.0.0.1:5173. Keep both terminals running.

### 4. Test the project in this order

1. Home → Products; search for VoltMove and filter by category.
2. Open a product's name to see details, select Compare on two models, then open comparison.
3. Add an item to the cart. Test quantity and removal.
4. Open Sign in → Create an account. Use a demo address (for example, demo@example.com) and a new demo password of at least 8 characters.
5. Open Cart, place a demo order, and verify the account order history. No payment is collected.
6. Open Support, submit a non-sensitive test ticket, and verify account ticket history.
7. Open Ask assistant. Ask “VoltGo 20 features”, “What is SoC?” and “How do I contact support?”.
8. Test the hamburger menu by reducing the window width (Chrome DevTools: F12, then Ctrl+Shift+M).
9. Sign out, then sign in again. Orders and tickets should persist.

### 5. Optional local LLM activation

The default chatbot is deliberately labelled **Catalogue answer (no LLM)**. To enable its generative mode, you need a compatible local Ollama model running on your computer. After you have a working local model, set OLLAMA_MODEL in backend/.env to its installed model name, and restart the backend. The backend sends public demonstration catalogue information and the question to the loopback-only local Ollama endpoint, http://127.0.0.1:11434/api/chat.

A successful generative reply is labelled **Local LLM answer**. If the model cannot respond, it clearly falls back to the catalogue helper. No cloud API key or paid API is required. Actual model installation and inference depend on your computer's hardware and are not bundled.

Do not give the assistant real personal, payment or technical safety information. Its responses are not validated battery engineering advice.

## Automated checks

From backend, run:

    .\venv\Scripts\python.exe -m unittest test_app -v

This tests the API in an isolated SQLite database, including authentication, data isolation, product retrieval, order creation, tickets, chatbot fallback, mocked local LLM wiring, logout and login.

From frontend, run:

    npm run build

The frontend build checks that the source can compile.

## Learn the code after completion

1. frontend/src/App.jsx: React components, useState, useEffect, search, cart and conditional rendering.
2. frontend/src/index.css: design system, Flexbox, Grid, CSS breakpoints and mobile navigation.
3. frontend/src/api.js: fetch, HTTP methods and authorization.
4. backend/main.py: FastAPI routes, Pydantic validation, dependency injection, authentication, CRUD.
5. backend/database.py and models.py: engine, sessions, schema and foreign keys.
6. backend/catalogue.py and chatbot.py: grounding and optional LLM integration.
7. backend/test_app.py: API integration tests with an isolated database.

## Prototype limitations

- Use on localhost only. Before public deployment, add HTTPS, production-grade session handling, throttling, CSRF strategy where applicable, migrations, logging, accessibility audit and further security testing. The frontend uses an in-memory token and cart; refreshing clears them, but database records persist.
- The demo initializes tables with create_all rather than migrations. Use an empty database.
- Product values and warranties are made up and are not purchasing guidance. The checkout does not process money.
- The local LLM integration is optional; do not describe the catalogue fallback as generative AI or claim that actual model inference is tested.
