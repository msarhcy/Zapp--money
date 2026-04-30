from fastapi import FastAPI
import joblib

app = FastAPI()

try:
    model = joblib.load("model.pkl")
except:
    model = None

@app.get("/")
def root():
    return {"status": "ML running"}

@app.post("/predict")
def predict(data: dict):
    if not model:
        return {"rail": "WALLET", "confidence": 0.5}

    features = [[
        data.get("amount", 0),
        data.get("user_trust", 0.5),
        data.get("tx_count", 1)
    ]]

    prediction = model.predict(features)[0]

    return {
        "rail": prediction,
        "confidence": 0.8
    }