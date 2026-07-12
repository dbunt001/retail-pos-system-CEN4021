from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    """
    Represents a cashier account used to authenticate users
    of the Retail POS System prototype.
    """

    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    password: str


class Product(SQLModel, table=True):
    """
    Represents a product that can be added to a shopping basket.
    """

    id: int | None = Field(default=None, primary_key=True)
    name: str
    price: float


class Basket(SQLModel, table=True):
    """
    Represents a customer transaction.

    A basket is created when a checkout begins and remains
    open until payment has been successfully processed.
    """

    id: int | None = Field(default=None, primary_key=True)

    # Indicates whether the basket is still being edited or has
    # been completed through the payment process.
    status: str = "OPEN"

    # Populated after a successful payment.
    cash_received: float | None = None
    change_due: float | None = None

    # Record when the basket was created and when payment occurred.
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    paid_at: str | None = None


class BasketItem(SQLModel, table=True):
    """
    Represents an individual product contained within a basket.
    Each record links a basket to a product and stores the
    selected quantity.
    """

    id: int | None = Field(default=None, primary_key=True)

    # Foreign key references.
    basket_id: int = Field(index=True)
    product_id: int = Field(index=True)

    # Quantity of the selected product.
    quantity: int = 1