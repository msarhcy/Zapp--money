import json
import os
import pickle
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

DATA_PATH = os.getenv("ML_DATA_CSV", "ml/training_data.csv")
MODEL_DIR = "models"
PKL_PATH = os.path.join(MODEL_DIR, "fraud_model.pkl")
JSON_PATH = os.path.join(MODEL_DIR, "fraud_model.json")


def main():
    if not os.path.exists(DATA_PATH):
        print(f"No training CSV found at {DATA_PATH}")
        return 0

    df = pd.read_csv(DATA_PATH)
    required = ["velocityPerMinute", "frequencyPerHour", "amountDeviation", "countryRisk", "relationshipSpread", "label"]
    if not all(col in df.columns for col in required):
        print("Missing required columns")
        return 1

    X = df[["velocityPerMinute", "frequencyPerHour", "amountDeviation", "countryRisk", "relationshipSpread"]]
    y = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = LogisticRegression(max_iter=200)
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    accuracy = float(accuracy_score(y_test, preds))

    os.makedirs(MODEL_DIR, exist_ok=True)
    with open(PKL_PATH, "wb") as f:
        pickle.dump(model, f)

    payload = {
        "version": f"fraud-model-{pd.Timestamp.utcnow().isoformat()}",
        "weights": model.coef_[0].tolist(),
        "bias": float(model.intercept_[0]),
        "accuracy": accuracy,
    }
    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f)

    print(json.dumps({"accuracy": accuracy, "pkl": PKL_PATH, "json": JSON_PATH}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
