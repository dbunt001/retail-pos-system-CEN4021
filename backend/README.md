# Retail POS Backend

**Technology:** Minimum FastAPI + SQLite backend for the CEN4021 Retail POS prototype.

## Run

From the `backend` directory:

```bash
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Swagger UI:

```text
http://127.0.0.1:8000/docs
```

Prototype login:

- Username: `cashier`
- Password: `password`

Protected calls use:

```text
Authorization: Bearer prototype-token-123
```
