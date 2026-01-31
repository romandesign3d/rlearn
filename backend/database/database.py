"""
Управление подключением к базе данных
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from .models import Base

# Путь к БД
DATABASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data")
os.makedirs(DATABASE_DIR, exist_ok=True)
DATABASE_PATH = os.path.join(DATABASE_DIR, "bash_learning.db")
DATABASE_URL = f"sqlite:///{DATABASE_PATH}"
ASYNC_DATABASE_URL = f"sqlite+aiosqlite:///{DATABASE_PATH}"

# Синхронный движок для инициализации
sync_engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False}, echo=False)
SyncSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=sync_engine)

# Асинхронный движок для FastAPI
async_engine = create_async_engine(ASYNC_DATABASE_URL, connect_args={"check_same_thread": False}, echo=False)
AsyncSessionLocal = async_sessionmaker(async_engine, class_=AsyncSession, expire_on_commit=False)


def init_db():
    """Создание всех таблиц в БД"""
    Base.metadata.create_all(bind=sync_engine)
    print(f"✓ Database initialized at {DATABASE_PATH}")


def get_sync_db() -> Session:
    """Получить синхронную сессию БД"""
    db = SyncSessionLocal()
    try:
        yield db
    finally:
        db.close()


async def get_async_db() -> AsyncSession:
    """Получить асинхронную сессию БД (для FastAPI)"""
    async with AsyncSessionLocal() as session:
        yield session
