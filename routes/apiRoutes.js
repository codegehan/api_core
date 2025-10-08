import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../firebase/firebaseConfig.js";

const JWT_SECRET = "MyS3cR3+K3y4aPI";

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { collection = "users", data } = req.body;

    if (!data || !data.email || !data.password) { return res.status(400).json({ success: false, message: "Missing 'email' or 'password' field." }); }

    const existingUser = await db.collection(collection).where("email", "==", data.email).get();

    if (!existingUser.empty) { return res.status(409).json({ success: false, message: "Email already registered." }); }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    const userRef = await db.collection(collection).add({...data, password: hashedPassword, createdAt: new Date() });

    const newUserDoc = await userRef.get();

    res.json({ success: true, message: "User registered successfully.", data: { id: newUserDoc.id, ...newUserDoc.data()} });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

router.post("/login", async (req, res) => {
  try {
    const { collection = "users", data } = req.body;

    if (!data || !data.email || !data.password) { return res .status(400).json({ success: false, message: "Email and password are required." });}

    const userSnapshot = await db.collection(collection).where("email", "==", data.email).get();

    if (userSnapshot.empty) { return res.status(404).json({ success: false, message: "User not found." }); }

    const userDoc = userSnapshot.docs[0];
    const userData = userDoc.data();

    const isMatch = await bcrypt.compare(data.password, userData.password);
    if (!isMatch) { return res.status(401).json({ success: false, message: "Invalid password." }); }

    const { password, ...cleanData } = userData;
    const token = jwt.sign({ id: userDoc.id, email: userData.email }, JWT_SECRET, { expiresIn: "3d" });

    res.json({ success: true, message: "Login successful.", token, data: { id: userDoc.id, ...cleanData },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


router.post("/add", async (req, res) => {
  try {
    const { collection, data } = req.body;

    if (!collection || !data) { return res.status(400).json({ error: "Both 'collection' and 'data' fields are required in the request body." }); }
    
    const docRef = await db.collection(collection).add(data);
    res.json({ success: true, message: `Document added to '${collection}' collection successfully. Doc id: ${docRef.id}` });
  } catch (error) {
    res.status(500).json({ success: false, message: `Error transaction.` });
  }
});

router.get("/get", async (req, res) => {
  try {
    const { collection, id } = req.query;
    if (!collection || !id) { return res.status(400).json({ success: false, message: "Missing 'collection' or 'id' query parameter." }); }

    const docRef = db.collection(collection).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) { return res.status(404).json({ success: false, message: `No document found with ID '${id}' in collection '${collection}'.` });
    }
    res.json({ success: true, message: "Successfully retrieved.", data: { id: doc.id, ...doc.data() } });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

router.get("/getAll", async (req, res) => {
  try {
    const { collection } = req.query;
    if (!collection) { return res.status(400).json({ success: false, message: "Missing 'collection' query parameter." }); }

    const snapshot = await db.collection(collection).get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ success: true, message: `Successfully retrieved all documents from '${collection}'.`, data: items });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

export default router;