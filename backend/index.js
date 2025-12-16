import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import fetch from "node-fetch";
import usersModel from "./models/users.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5001;

mongoose.connect("mongodb://127.0.0.1:27017/users")



app.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    const existingUser = await usersModel.findOne({ username });
    if (existingUser) {
      return res.status(409).json({ message: "Username already taken" });
    }

    const user = await usersModel.create({ username, password });
    res.status(201).json(user);

  } catch (err) {
    res.status(500).json({ message: "Server error", error: err });
  }
});



app.post("/save-recipe", async (req, res) => {
  const { userId, recipe } = req.body;

  // Check if userId is provided
  if (!userId) {
    return res.status(400).json({ message: "User not logged in" });
  }

  // Check if recipe is valid
  if (!recipe || !recipe.title || !recipe.ingredients || !recipe.instructions) {
    return res.status(400).json({ message: "Invalid recipe data" });
  }

  try {
    // Find user by ID and push new recipe into savedRecipes array
    const updatedUser = await usersModel.findByIdAndUpdate(
      userId,
      { $push: { savedRecipes: recipe } },
      { new: true } // Return the updated document
    );

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    // Log full updated user document
    console.log("✅ FULL UPDATED USER DOCUMENT:");
    console.log(updatedUser);

    // Return updated user object to frontend
    res.status(200).json(updatedUser);
  } catch (err) {
    console.error("❌ Error saving recipe:", err);
    res.status(500).json({ message: "Server error", error: err });
  }
});




app.post('/login', (req, res) => {
  const { username, password } = req.body;

  usersModel.findOne({ username })
    .then(user => {
      if (user) {
        if (user.password === password) {
          // send back user object excluding password
          const { _id, username, savedRecipes } = user;
          res.json({ status: "Success", user: { _id, username, savedRecipes } });
        } else {
          res.json({ status: "Error", message: "Incorrect Password" });
        }
      } else {
        res.json({ status: "Error", message: "No record existed" });
      }
    })
    .catch(err => res.status(500).json({ status: "Error", message: "Server error" }));
});


app.get("/", (req, res) => {
  res.send("✅ Backend is running locally!");
});

app.post("/api/chatgpt", async (req, res) => {
  try {
    const { prompt } = req.body;

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "Local Dev",
        },
        body: JSON.stringify({
          model: "google/gemma-3-12b-it:free",
          messages: [{ role: "user", content: prompt }],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("❌ OpenRouter Error:", data);
      return res.status(500).json({ reply: "❌ OpenRouter Error" });
    }

    res.json({
      reply: data.choices?.[0]?.message?.content || "No response",
    });
  } catch (err) {
    console.error("❌ Backend Error:", err);
    res.status(500).json({ reply: "❌ Backend Error" });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

