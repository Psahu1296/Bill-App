import express from "express";
import { getActivity } from "../controllers/watchController";
import { hasWatchKey } from "../middlewares/watchKey";

const router = express.Router();

router.get("/activity", hasWatchKey, getActivity);

export default router;
