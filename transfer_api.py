from fastapi import FastAPI
import requests
from connect import supabase

app = FastAPI()

FRAUD_API = "http://127.0.0.1:8000/fraud-score"

# =========================
# SAFE TRANSFER ENDPOINT
# =========================
@app.post("/transfer")
def transfer(data: dict):

    sender = data["sender"]
    receiver = data["receiver"]
    amount = data["amount"]

    # =========================
    # 1. CALL FRAUD AI
    # =========================
    risk_response = requests.post(FRAUD_API, json={
        "amount": amount,
        "avg_tx": data.get("avg_tx", 0),
        "trust_score": data.get("trust_score", 0.5),
        "tx_last_5min": data.get("tx_last_5min", 0),
        "tx_count": data.get("tx_count", 1)
    }).json()

    # =========================
    # 2. DECISION ENGINE
    # =========================
    if risk_response["action"] == "BLOCK":
    # instead of rejecting instantly → HOLD
    supabase.rpc("hold_funds", {
        "p_wallet_id": sender_wallet_id,
        "p_amount": amount
    }).execute()

    return {
        "success": False,
        "status": "HELD",
        "message": "Funds temporarily held for review",
        "risk": risk_response
    }

if risk_response["action"] == "REVIEW":
    return {
        "success": False,
        "status": "REVIEW",
        "message": "Transaction under review",
        "risk": risk_response
    }
    # =========================
    # 3. EXECUTE SUPABASE TRANSFER
    # =========================
    result = supabase.rpc("process_transfer", {
        "sender": sender,
        "receiver": receiver,
        "amount": amount
    }).execute()

    return {
        "success": True,
        "transfer": result.data,
        "risk": risk_response
    }