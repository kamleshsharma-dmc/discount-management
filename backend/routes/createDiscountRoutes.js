import express from "express";

import {
  createShopifyDiscount,
  getDiscountTypes,
} from "../controllers/createDiscountController.js";

const router = express.Router();

// GET: Fetch discount types
router.get("/types", getDiscountTypes);

// POST: Create discount
router.post("/", createShopifyDiscount);

export default router;