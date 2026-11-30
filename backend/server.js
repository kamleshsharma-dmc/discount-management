import "dotenv/config";
import express from "express";
import discountRoutes from "./routes/discountRoutes.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));
app.use("/api", discountRoutes);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});