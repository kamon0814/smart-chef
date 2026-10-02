/**
 * Shopping Routes
 */

import express from "express";
import * as shoppingController from "../controllers/shoppingController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticate, shoppingController.getItems);
router.post("/", authenticate, shoppingController.createItem);
router.put("/:id", authenticate, shoppingController.updateItem);
router.patch("/:id/toggle", authenticate, shoppingController.toggleCheck);
router.delete("/:id", authenticate, shoppingController.deleteItem);
router.post("/clear-checked", authenticate, shoppingController.clearChecked);

export default router;
