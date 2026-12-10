import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import discountRoutes from "./routes/discountRoutes.js";
import { requireAdminSession } from "./middleware/adminAuth.js";
import connectDB from "./config/db.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import createDiscountRoutes from "./routes/createDiscountRoutes.js";
import influencerRoutes from "./routes/influencerRoutes.js";
import influencerCouponRoutes from "./routes/influencerCouponRoutes.js";
import shopifyWebhookRoutes from "./routes/shopifyWebhookRoutes.js";
import influencerReportRoutes from "./routes/influencerReportRoutes.js";
import collectionRoutes from "./routes/collectionRoutes.js";

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const vercelPreviewOrigin =
  /^https:\/\/discount-management(?:-[a-z0-9-]+)?\.vercel\.app$/;

app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      const isLocalOrigin =
        /^https?:\/\/(localhost|127\.0\.0\.1):5173$/.test(origin || "");

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isLocalOrigin ||
        vercelPreviewOrigin.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS: " + origin));
      }
    },
  })
);

app.use("/api/webhooks/shopify", shopifyWebhookRoutes);
app.use(express.json());
app.use(express.static("public"));
app.use("/api/auth", authRoutes);
app.use("/api/analytics", requireAdminSession, analyticsRoutes);

// Influencer APIs
app.use("/api/influencers", influencerRoutes);
app.use("/api/influencer-coupons", influencerCouponRoutes);

app.use("/api/discount-creation",
  requireAdminSession,
  createDiscountRoutes
);
app.use("/api", requireAdminSession, discountRoutes);

app.use(
    "/api/influencer-reports",
    requireAdminSession,
    influencerReportRoutes
);

app.use("/api/collections", collectionRoutes);
// app.listen(PORT, () => {
//   console.log(`Server running at http://localhost:${PORT}`);
// });

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();