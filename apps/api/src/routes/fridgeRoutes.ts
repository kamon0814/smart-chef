/**
 * Fridge Routes
 */

import express from "express";
import * as fridgeController from "../controllers/fridgeController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticate, fridgeController.getItems);
router.post("/", authenticate, fridgeController.createItem);
router.put("/:id", authenticate, fridgeController.updateItem);
router.delete("/:id", authenticate, fridgeController.deleteItem);

export default router;
