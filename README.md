# retail-pos-system-CEN4021

 A lightweight Point-of-Sale (POS) System developed for **CEN4021 – Software Engineering II**.

This project simulates the checkout workflow of a small retail business by providing cashier authentication, shopping cart management, cash payment processing, tax calculation, and receipt generation through a modern web interface backed by a FastAPI REST API.

---


# Features

### Authentication
- Cashier login
- Session management
- Protected API endpoints
- User authentication

### Shopping Cart
- Browse available products
- Add products to cart
- Update quantities
- Remove products
- Automatic subtotal calculation

### Checkout
- Automatic 7% sales tax calculation
- Cash payment processing
- Insufficient payment validation
- Change calculation

### Receipt Generation
- Itemized receipt
- Transaction totals
- Cash received
- Change due
- Receipt printing support

---

# Tech Stack

### Frontend

- HTML5
- CSS3
- JavaScript (Vanilla)

### Backend

- Python
- FastAPI
- SQLModel
- Uvicorn

### Database

- SQLite

---

# Project Structure

```text
retail-pos-system-CEN4021
│
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── README.md
│   └── requirements.txt
│
├── frontend/
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   └── README.md
│
├── images/
│   ├── Checkout.png
│   ├── Payment.png
│   ├── Receipt.png
│   └── TC01_login.png
│
└── README.md
```

---

# Functional Requirements Implemented

- User Authentication
- Product Selection
- Shopping Cart Management
- Sales Tax Calculation
- Cash Payment Processing
- Receipt Generation

---

# Testing

The prototype was validated through functional testing covering:

- Login
- Invalid Login
- Product Selection
- Add to Cart
- Quantity Updates
- Remove Items
- Sales Tax Calculation
- Successful Cash Payment
- Insufficient Payment Validation
- Receipt Generation

**Result:** 10/10 Functional Test Cases Passed

# Application Preview

 
<p align="center">
  <img src="images/TC01_Login.png" alt="Login Screen" width="45%">
  <img src="images/Checkout.png" alt="Checkout Screen" width="45%">
</p>

<p align="center">
  <img src="images/Payment.png" alt="Payment Screen" width="45%">
  <img src="images/Receipt.png" alt="Receipt Screen" width="45%">
</p>
  
---

# Team

**SEG 10**

- Don Bunt
- Yeralie De Jesus
- Rody Leyva

---

# Course

Software Engineering II (CEN4021)

Florida International University

Summer 2026