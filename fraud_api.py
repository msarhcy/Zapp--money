from fastapi import FastAPI
import joblib
import numpy as np

app = FastAPI()

# load trained model
model = joblib.load("fraud_model.pkl")

# =========================
# FRAUD SCORING ENDPOINT
# =========================
@app.post("/fraud-score")
def fraud_score(data: dict):

    features = np.array([[
        data["amount"],
        data["avg_tx"],
        data["trust_score"],
        data["tx_last_5min"],
        data["tx_count"]
    ]])

    prediction = model.predict(features)[0]
    risk_prob = model.predict_proba(features)[0][1]

    if risk_prob > 0.7:
        action = "BLOCK"
    elif risk_prob > 0.4:
        action = "REVIEW"
    else:
        action = "ALLOW"

    return {
        "fraud": bool(prediction),
        "risk_score": float(risk_prob),
        "action": action
    }