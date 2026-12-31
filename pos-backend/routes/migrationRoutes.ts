import express from "express";
import multer from "multer";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
import { uploadAndMigrateDb } from "../controllers/migrationController";

const router = express.Router();

// Configure multer to temporarily store the uploaded SQLite file
const upload = multer({ dest: "/tmp/migration-uploads/" });

// This writes users and their passwords, so the admin check must run before the file is accepted.
router.post("/upload", isVerifiedUser, isAdmin, upload.single("database"), uploadAndMigrateDb);

export default router;
