
import express from "express";

import {
  createInfluencer,
  getAllInfluencers,
  getInfluencerById,
  updateInfluencer,
  updateInfluencerStatus,
} from "../controllers/influencerController.js";

const router = express.Router();

router.post("/", createInfluencer);

router.get("/", getAllInfluencers);

router.get("/:id", getInfluencerById);

router.put("/:id", updateInfluencer);

router.patch("/:id/status", updateInfluencerStatus);

export default router;
