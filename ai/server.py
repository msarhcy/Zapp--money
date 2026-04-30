from flask import Flask, request, jsonify
from ai.ai_engine import score_route, predict_fx, detect_fraud

app = Flask(__name__)

@app.route("/")
def home():
    return jsonify({"status": "AI ENGINE ONLINE", "version": "v3"})

@app.route("/score-route", methods=["POST"])
def score():
    data = request.json

    result = score_route(
        data["cost"],
        data["speed"],
        data["reliability"],
        data["liquidity"],
        data.get("route_key", None)
    )

    return jsonify({"score": result})

@app.route("/fx", methods=["POST"])
def fx():
    data = request.json
    return jsonify({"rate": predict_fx(data["rate"])})

@app.route("/fraud", methods=["POST"])
def fraud():
    data = request.json
    return jsonify(detect_fraud(
        data["amount"],
        data.get("velocity", 1),
        data.get("country_risk", 0.1)
    ))

if __name__ == "__main__":
    app.run(port=4000, debug=True)