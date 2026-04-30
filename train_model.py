from connect import supabase
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
import joblib

# =========================
# LOAD DATA
# =========================
tx = supabase.table("transactions").select("*").execute().data
users = supabase.table("user_profiles").select("*").execute().data

df_tx = pd.DataFrame(tx)
df_users = pd.DataFrame(users)

df = df_tx.merge(df_users, on="user_id", how="left").fillna(0)

# =========================
# SAFETY CHECK (CRITICAL FIX)
# =========================
if len(df) < 5:
    print("⚡ Not enough real data — generating synthetic dataset...")

    df = pd.concat([df] * 50, ignore_index=True)

    df["amount"] = np.random.randint(10, 10000, size=len(df))
    df["avg_tx"] = np.random.randint(50, 5000, size=len(df))
    df["trust_score"] = np.random.uniform(0.1, 1.0, size=len(df))
    df["tx_last_5min"] = np.random.randint(0, 10, size=len(df))
    df["tx_count"] = np.random.randint(1, 100, size=len(df))

# =========================
# FEATURES
# =========================
features = [
    "amount",
    "avg_tx",
    "trust_score",
    "tx_last_5min",
    "tx_count"
]

X = df[features]

# =========================
# BETTER LABELING (SIMULATED BUT SMARTER)
# =========================

df["label"] = (
    (df["amount"] > df["avg_tx"] * 6) |   # unusual spike
    (df["trust_score"] < 0.25) |         # low trust
    (df["tx_last_5min"] > 6)             # velocity abuse
).astype(int)

# =========================
# TRAIN / TEST SPLIT (SAFE)
# =========================
if len(df) < 10:
    print("⚠️ Small dataset — skipping split")
    X_train, y_train = X, y
else:
    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        random_state=42
    )

# =========================
# TRAIN MODEL
# =========================
model = RandomForestClassifier(
    n_estimators=150,
    max_depth=6,
    random_state=42
)

model.fit(X_train, y_train)

# =========================
# SAVE MODEL
# =========================
joblib.dump(model, "fraud_model.pkl")

print("✅ Fraud model trained successfully!")
print("📊 Dataset size:", len(df))