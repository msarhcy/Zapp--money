const express = require("express");
const cors = require("cors");

const routes = require("./routes");

const app = express();

app.use(cors());
app.use(express.json());

// API V1 ENTRY
app.use("/api/v1", routes);

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    system: "Banking OS API Layer v1"
  });
});

module.exports = app;