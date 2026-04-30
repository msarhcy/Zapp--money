from flask import Flask, request, jsonify
from engine import ai_decision

app = Flask(__name__)

@app.route("/score-route", methods=["POST"])
def score_route():
    data = request.json

    result = ai_decision(
        data.get("cost", 0),
        data.get("speed", 0),
        data.get("reliability", 0),
        data.get("liquidity", 0),
        data.get("amount", 0)
    )

    return jsonify(result)

if __name__ == "__main__":
    app.run(port=4000)