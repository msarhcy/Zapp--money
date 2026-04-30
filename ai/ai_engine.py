import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

# =====================================================
# MOCK TRAINING DATA (replace with real ledger later)
# =====================================================
data = pd.DataFrame({
    "cost": np.random.rand(1000),
    "speed": np.random.rand(1000),
    "reliability": np.random.rand(1000),
    "liquidity": np.random.rand(1000),
    "success": np.random.randint(0, 2, 1000)
})

FEATURES = ["cost", "speed", "reliability", "liquidity"]

X = data[FEATURES]
y = data["success"]

# =====================================================
# AI MODEL (Routing Brain v3)
# =====================================================
model = RandomForestClassifier(
    n_estimators=300,
    max_depth=12,
    min_samples_split=5,
    random_state=42
)

model.fit(X, y)

# =====================================================
# ROUTE SCORING ENGINE (v3 CORE)
# =====================================================
def score_route(cost, speed, reliability, liquidity):
    """
    AI probability score for route success
    Output: 0.0 → 1.0
    """

    features = pd.DataFrame([{
        "cost": float(cost),
        "speed": float(speed),
        "reliability": float(reliability),
        "liquidity": float(liquidity)
    }])

    prob = model.predict_proba(features)[0][1]

    # safety normalization (prevents extreme values)
    prob = max(0.0, min(1.0, float(prob)))

    return round(prob, 6)


# =====================================================
# FX ENGINE (market micro-volatility simulation)
# =====================================================
def predict_fx(rate):
    """
    Simulates real FX movement noise
    """

    volatility = np.random.normal(0, 0.0012)
    adjusted = rate * (1 + volatility)

    return round(float(adjusted), 6)


# =====================================================
# FRAUD DETECTION ENGINE v3 (risk scoring)
# =====================================================
def detect_fraud(amount, velocity=1, country_risk=0.1):
    """
    Risk engine (0 → safe, 1 → high risk)
    """

    risk_score = 0.0

    # large transaction pressure
    if amount > 100000:
        risk_score += 0.5
    elif amount > 50000:
        risk_score += 0.25

    # velocity attack detection
    if velocity > 15:
        risk_score += 0.4
    elif velocity > 8:
        risk_score += 0.2

    # geographic risk
    risk_score += float(country_risk)

    risk_score = round(min(risk_score, 1.0), 3)

    return {
        "is_fraud": risk_score >= 0.7,
        "risk_score": risk_score
    }


# =====================================================
# ROUTE RANKING ENGINE (AI decision layer)
# =====================================================
def rank_routes(routes):
    """
    Returns routes sorted by AI score
    """

    if not routes:
        return []

    scored_routes = []

    for r in routes:
        score = score_route(
            r.get("cost", 0),
            r.get("speed", 0),
            r.get("reliability", 0),
            r.get("liquidity", 0)
        )

        scored_routes.append({
            **r,
            "ai_score": score
        })

    return sorted(scored_routes, key=lambda x: x["ai_score"], reverse=True)