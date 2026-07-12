from pathlib import Path

from sqlmodel import Session, SQLModel, create_engine, select

from models import Product, User

# Create the path to the local SQLite database file.
DB_PATH = Path(__file__).resolve().parent / "retail_pos.db"

# Configure the SQLite database engine.
# check_same_thread=False allows FastAPI to access the database
# across multiple requests during development.
engine = create_engine(
    f"sqlite:///{DB_PATH}",
    connect_args={"check_same_thread": False},
)


def get_session():
    """
    Create and return a database session.

    FastAPI uses this function as a dependency to provide
    a database session for each API request.
    """
    with Session(engine) as session:
        yield session


def create_db_and_seed() -> None:
    """
    Create the database tables if they do not already exist.

    If the database is empty, insert a default cashier account
    and a small set of sample products used by the prototype.
    """

    # Create all tables defined in the SQLModel classes.
    SQLModel.metadata.create_all(engine)

    with Session(engine) as session:

        # Add a default user only if one does not already exist.
        if session.exec(select(User)).first() is None:
            session.add(
                User(
                    username="cashier",
                    password="password",
                )
            )

        # Populate the product catalog the first time the
        # application is started.
        if session.exec(select(Product)).first() is None:
            session.add_all([
                Product(name="Coke", price=2.00),
                Product(name="Chips", price=3.50),
                Product(name="Candy", price=1.25),
                Product(name="Water", price=1.00),
            ])

        # Save all changes to the database.
        session.commit()