from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import secrets
import time

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal, get_db
from models import Product, User, LoginSession, Order, OrderItem, Ticket
from catalogue import PRODUCTS, FAQS
from chatbot import reply

password_hash = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def product_json(p):
    return {"id":p.id, "name":p.name, "category":p.category, "price":p.price,
            "description":p.description, "features":p.features.split("|"), "warranty":p.warranty}


def user_json(user):
    return {"id":user.id, "name":user.name, "email":user.email}


def order_json(order):
    return {"id":order.id, "status":order.status, "total":order.total, "created_at":order.created_at,
            "items":[{"product_id":i.product_id, "name":i.product_name, "price":i.price,
                      "quantity":i.quantity} for i in order.items]}


def ticket_json(ticket):
    return {"id":ticket.id, "subject":ticket.subject, "message":ticket.message,
            "status":ticket.status, "created_at":ticket.created_at}


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.scalar(select(Product.id).limit(1)) is None:
            db.add_all([Product(**p) for p in PRODUCTS])
            db.commit()
    yield


app = FastAPI(title="VoltHub API", version="1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET","POST","OPTIONS"],
    allow_headers=["Authorization","Content-Type"],
)


class RegisterInput(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class CartItem(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=10)


class OrderInput(BaseModel):
    items: list[CartItem] = Field(min_length=1, max_length=20)


class TicketInput(BaseModel):
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=10, max_length=1000)


class ChatInput(BaseModel):
    question: str = Field(min_length=1, max_length=500)


def get_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
             db: Session = Depends(get_db)):
    if not credentials:
        raise HTTPException(401, "Sign in to continue")
    session = db.get(LoginSession, digest(credentials.credentials))
    if not session or session.expires_at <= int(time.time()):
        raise HTTPException(401, "Session expired; sign in again")
    user = db.get(User, session.user_id)
    if not user:
        raise HTTPException(401, "Invalid session")
    return user


def create_session(db, user):
    token = secrets.token_urlsafe(32)
    db.add(LoginSession(token_hash=digest(token), user_id=user.id,
                        expires_at=int(time.time()) + 8 * 60 * 60))
    db.commit()
    return {"access_token":token, "token_type":"bearer", "user":user_json(user)}


@app.get("/")
def home():
    return {"message":"VoltHub Backend is Running", "demo": True}


@app.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(select(Product.id).limit(1))
    return {"status":"ok", "database":engine.dialect.name}


@app.get("/products")
def products(db: Session = Depends(get_db)):
    return [product_json(p) for p in db.scalars(select(Product).order_by(Product.id))]


@app.get("/products/{product_id}")
def product_detail(product_id: int, db: Session = Depends(get_db)):
    p = db.get(Product, product_id)
    if p is None:
        raise HTTPException(404, "Product not found")
    return product_json(p)


@app.get("/faqs")
def faqs():
    return FAQS


@app.post("/auth/register", status_code=201)
def register(data: RegisterInput, db: Session = Depends(get_db)):
    email = str(data.email).lower()
    user = User(name=data.name.strip(), email=email, password_hash=password_hash.hash(data.password))
    if len(user.name) < 2:
        raise HTTPException(422, "Enter a name")
    db.add(user)
    try:
        db.flush()
        return create_session(db, user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An account already exists with that email")


@app.post("/auth/login")
def login(data: LoginInput, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == str(data.email).lower()))
    if not user or not password_hash.verify(data.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    return create_session(db, user)


@app.get("/auth/me")
def me(user: User = Depends(get_user)):
    return user_json(user)


@app.post("/auth/logout")
def logout(credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
           db: Session = Depends(get_db)):
    if credentials:
        session = db.get(LoginSession, digest(credentials.credentials))
        if session:
            db.delete(session)
            db.commit()
    return {"message":"Signed out"}


@app.post("/orders", status_code=201)
def place_order(data: OrderInput, user: User = Depends(get_user), db: Session = Depends(get_db)):
    quantities = {}
    for row in data.items:
        quantities[row.product_id] = quantities.get(row.product_id, 0) + row.quantity
        if quantities[row.product_id] > 10:
            raise HTTPException(422, "Maximum 10 units per product in a demo order")
    items = []
    for product_id, quantity in quantities.items():
        p = db.get(Product, product_id)
        if not p:
            raise HTTPException(404, "Product not found")
        items.append(OrderItem(product_id=p.id, product_name=p.name, price=p.price, quantity=quantity))
    order = Order(user_id=user.id, total=sum(i.price * i.quantity for i in items),
                  created_at=now(), status="Demo order received", items=items)
    db.add(order)
    db.commit()
    return order_json(order)


@app.get("/orders")
def orders(user: User = Depends(get_user), db: Session = Depends(get_db)):
    return [order_json(o) for o in db.scalars(
        select(Order).where(Order.user_id == user.id).order_by(Order.id.desc()))]


@app.post("/support/tickets", status_code=201)
def create_ticket(data: TicketInput, user: User = Depends(get_user), db: Session = Depends(get_db)):
    ticket = Ticket(user_id=user.id, subject=data.subject.strip(), message=data.message.strip(),
                    status="Open", created_at=now())
    if len(ticket.subject) < 3 or len(ticket.message) < 10:
        raise HTTPException(422, "Please add meaningful subject and message")
    db.add(ticket)
    db.commit()
    return ticket_json(ticket)


@app.get("/support/tickets")
def tickets(user: User = Depends(get_user), db: Session = Depends(get_db)):
    return [ticket_json(t) for t in db.scalars(
        select(Ticket).where(Ticket.user_id == user.id).order_by(Ticket.id.desc()))]


@app.post("/chat")
def chat(data: ChatInput, db: Session = Depends(get_db)):
    catalogue = [product_json(p) for p in db.scalars(select(Product).order_by(Product.id))]
    return reply(data.question, catalogue)
