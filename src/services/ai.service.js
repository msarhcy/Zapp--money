import axios from "axios";

export async function scoreRoute({ cost, speed, reliability, liquidity }) {
  const res = await axios.post("http://localhost:4000/score-route", {
    cost,
    speed,
    reliability,
    liquidity,
  });

  return res.data.score;
}