from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from database import create_db_and_seed, get_session
from models import Basket, BasketItem, Product, User


# Create the FastAPI application used by the Retail POS prototype.
app = FastAPI(title="Retail POS Prototype API")


# Allow the locally hosted frontend to communicate with the backend API.
# The open CORS settings are acceptable for this classroom prototype,
# but they would need to be restricted in a production application.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Sales tax rate used when calculating basket totals.
TAX_RATE = 0.07

# Fixed bearer token used for prototype authentication.
VALID_TOKEN = "prototype-token-123"


@app.on_event("startup")
def startup() -> None:
    """
    Initialize the SQLite database when the application starts.

    The database setup function creates the required tables and inserts
    the default user and product data if the database is empty.
    """
    create_db_and_seed()


# Request model used by the login endpoint.
class LoginRequest(BaseModel):
    username: str
    password: str


# Request model used when adding a product to a basket.
class AddItemRequest(BaseModel):
    # The alias keeps the API field name consistent with JavaScript naming.
    product_id: int = Field(alias="productId")

    # Allow the model to accept either productId or product_id.
    model_config = {"populate_by_name": True}


# Request model used when changing an item's quantity.
class UpdateItemRequest(BaseModel):
    # Prevent invalid quantities such as zero or negative numbers.
    quantity: int = Field(ge=1)


# Request model used when processing a cash payment.
class PayBasketRequest(BaseModel):
    # The cash amount must be greater than zero.
    cash_received: float = Field(alias="cashReceived", gt=0)

    # Allow the model to accept either cashReceived or cash_received.
    model_config = {"populate_by_name": True}


def require_token(
    authorization: Annotated[str | None, Header()] = None,
) -> None:
    """
    Validate the bearer token included in the Authorization header.

    All basket-related endpoints use this function as a dependency.
    A request without the expected token is rejected with a 401 error.
    """
    if authorization != f"Bearer {VALID_TOKEN}":
        raise HTTPException(
            status_code=401,
            detail="Unauthorized",
        )


def money(value: float) -> float:
    """
    Round monetary values to two decimal places.

    The small adjustment helps reduce common floating-point rounding errors.
    """
    return round(value + 1e-9, 2)


def get_basket_or_404(
    session: Session,
    basket_id: int,
) -> Basket:
    """
    Retrieve a basket from the database by its identifier.

    A 404 error is returned when the requested basket does not exist.
    """
    basket = session.get(Basket, basket_id)

    if basket is None:
        raise HTTPException(
            status_code=404,
            detail="Basket not found",
        )

    return basket


def ensure_open(basket: Basket) -> None:
    """
    Verify that a basket is still open for modification.

    Paid baskets cannot be updated, deleted, or paid a second time.
    """
    if basket.status != "OPEN":
        raise HTTPException(
            status_code=409,
            detail="Basket is already paid",
        )


def calculate_basket(
    session: Session,
    basket: Basket,
) -> dict:
    """
    Calculate and return the current state of a basket.

    This function retrieves all basket items, calculates each line total,
    and returns the subtotal, sales tax, total, payment, and change values.
    Every basket operation calls this function so the frontend always
    receives a fully recalculated basket.
    """

    # Retrieve all item records associated with the basket.
    rows = session.exec(
        select(BasketItem).where(
            BasketItem.basket_id == basket.id
        )
    ).all()

    items = []
    subtotal = 0.0

    # Build the basket item response and calculate line totals.
    for row in rows:
        product = session.get(Product, row.product_id)

        # Skip the item if its associated product no longer exists.
        if product is None:
            continue

        line_total = money(product.price * row.quantity)
        subtotal += line_total

        items.append({
            "productId": product.id,
            "name": product.name,
            "unitPrice": money(product.price),
            "quantity": row.quantity,
            "lineTotal": line_total,
        })

    # Calculate the transaction totals.
    subtotal = money(subtotal)
    tax = money(subtotal * TAX_RATE)
    total = money(subtotal + tax)

    # Return one consistent basket structure for every basket operation.
    return {
        "basketId": basket.id,
        "status": basket.status,
        "items": items,
        "subtotal": subtotal,
        "tax": tax,
        "total": total,
        "cashReceived": (
            money(basket.cash_received)
            if basket.cash_received is not None
            else None
        ),
        "change": (
            money(basket.change_due)
            if basket.change_due is not None
            else None
        ),
        "createdAt": basket.created_at,
        "paidAt": basket.paid_at,
    }


@app.post("/login")
def login(
    request: LoginRequest,
    session: Session = Depends(get_session),
) -> dict:
    """
    Authenticate a user and return the prototype bearer token.

    Invalid credentials are rejected with a 401 response.
    """

    # Find the user record that matches the submitted username.
    user = session.exec(
        select(User).where(
            User.username == request.username
        )
    ).first()

    # Reject the request when the user does not exist or the password is wrong.
    if user is None or user.password != request.password:
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password",
        )

    return {
        "token": VALID_TOKEN,
        "username": user.username,
    }


@app.post(
    "/baskets",
    dependencies=[Depends(require_token)],
)
def new_basket(
    session: Session = Depends(get_session),
) -> dict:
    """
    Create a new empty basket and return its calculated state.
    """

    basket = Basket()

    session.add(basket)
    session.commit()
    session.refresh(basket)

    return calculate_basket(session, basket)


@app.get(
    "/baskets/{basket_id}",
    dependencies=[Depends(require_token)],
)
def get_basket(
    basket_id: int,
    session: Session = Depends(get_session),
) -> dict:
    """
    Retrieve and return the current state of an existing basket.
    """

    basket = get_basket_or_404(session, basket_id)

    return calculate_basket(session, basket)


@app.post(
    "/baskets/{basket_id}/items",
    dependencies=[Depends(require_token)],
)
def add_basket_item(
    basket_id: int,
    request: AddItemRequest,
    session: Session = Depends(get_session),
) -> dict:
    """
    Add a product to a basket.

    If the selected product is already in the basket, its quantity
    is increased by one instead of creating a duplicate line item.
    """

    basket = get_basket_or_404(session, basket_id)
    ensure_open(basket)

    # Verify that the requested product exists.
    product = session.get(Product, request.product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    # Check whether the product is already in the basket.
    item = session.exec(
        select(BasketItem).where(
            BasketItem.basket_id == basket_id,
            BasketItem.product_id == request.product_id,
        )
    ).first()

    if item is None:
        # Add the product as a new basket item.
        item = BasketItem(
            basket_id=basket_id,
            product_id=request.product_id,
            quantity=1,
        )
    else:
        # Increase the quantity when the product is already present.
        item.quantity += 1

    session.add(item)
    session.commit()

    return calculate_basket(session, basket)


@app.put(
    "/baskets/{basket_id}/items/{product_id}",
    dependencies=[Depends(require_token)],
)
def update_basket_item(
    basket_id: int,
    product_id: int,
    request: UpdateItemRequest,
    session: Session = Depends(get_session),
) -> dict:
    """
    Update the quantity of an existing basket item.

    The updated and fully recalculated basket is returned.
    """

    basket = get_basket_or_404(session, basket_id)
    ensure_open(basket)

    # Locate the requested item within the basket.
    item = session.exec(
        select(BasketItem).where(
            BasketItem.basket_id == basket_id,
            BasketItem.product_id == product_id,
        )
    ).first()

    if item is None:
        raise HTTPException(
            status_code=404,
            detail="Basket item not found",
        )

    item.quantity = request.quantity

    session.add(item)
    session.commit()

    return calculate_basket(session, basket)


@app.delete(
    "/baskets/{basket_id}/items/{product_id}",
    dependencies=[Depends(require_token)],
)
def delete_basket_item(
    basket_id: int,
    product_id: int,
    session: Session = Depends(get_session),
) -> dict:
    """
    Remove an item from an open basket.

    The basket totals are recalculated after the item is deleted.
    """

    basket = get_basket_or_404(session, basket_id)
    ensure_open(basket)

    # Locate the requested item within the basket.
    item = session.exec(
        select(BasketItem).where(
            BasketItem.basket_id == basket_id,
            BasketItem.product_id == product_id,
        )
    ).first()

    if item is None:
        raise HTTPException(
            status_code=404,
            detail="Basket item not found",
        )

    session.delete(item)
    session.commit()

    return calculate_basket(session, basket)


@app.post(
    "/baskets/{basket_id}/payment",
    dependencies=[Depends(require_token)],
)
def pay_basket(
    basket_id: int,
    request: PayBasketRequest,
    session: Session = Depends(get_session),
) -> dict:
    """
    Process a cash payment for an open basket.

    The payment is rejected when the basket is empty or when the
    cash received is less than the basket total. A successful payment
    marks the basket as paid, calculates change, records the payment
    time, and returns the completed basket.
    """

    basket = get_basket_or_404(session, basket_id)
    ensure_open(basket)

    # Calculate the current basket before validating payment.
    calculated = calculate_basket(session, basket)

    if not calculated["items"]:
        raise HTTPException(
            status_code=400,
            detail="Cannot pay an empty basket",
        )

    cash_received = money(request.cash_received)

    # Reject the payment when the customer has not provided enough cash.
    if cash_received < calculated["total"]:
        raise HTTPException(
            status_code=400,
            detail="Insufficient payment",
        )

    # Store the successful payment details.
    basket.status = "PAID"
    basket.cash_received = cash_received
    basket.change_due = money(
        cash_received - calculated["total"]
    )
    basket.paid_at = datetime.now(
        timezone.utc
    ).isoformat()

    session.add(basket)
    session.commit()
    session.refresh(basket)

    return calculate_basket(session, basket)