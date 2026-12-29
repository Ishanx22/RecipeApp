// Home.js
import { useState } from "react";
import "./Home.css";
import Header from "../components/Header";
import Footer from "../components/Footer";

export default function Home() {
  const [ingredient, setIngredient] = useState("");
  const [items, setItems] = useState([]);
  const [recipe, setRecipe] = useState("");
  const [structuredRecipe, setStructuredRecipe] = useState(null);
  const [loading, setLoading] = useState(false);
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [recommendations, setRecommendations] = useState(null);
  const [recommendationError, setRecommendationError] = useState("");
  const [findingMatches, setFindingMatches] = useState(false);

  function handleChange(event) {
    setIngredient(event.target.value);
  }

  function handleAddIngredient() {
    if (ingredient.trim() === "") return;
    setItems((prev) => [...prev, ingredient.trim()]);
    setIngredient("");
  }

  function handleRemoveLast() {
    setItems((prev) => prev.slice(0, -1));
  }

  function handleResetList() {
    setItems([]);
  }

  function handleCopyRecipe() {
    navigator.clipboard.writeText(recipe);
    alert("📋 Recipe copied to clipboard!");
  }

  async function handleFindMatches() {
    setFindingMatches(true);
    setRecommendationError("");
    setRecommendations(null);

    try {
      const response = await fetch("/api/recipes/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ingredients: items })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not find matches");
      }
      setRecommendations(data.recommendations);
    } catch (error) {
      setRecommendationError(error.message || "Could not find matches");
    } finally {
      setFindingMatches(false);
    }
  }

  async function handleGetRecipe() {
    setLoading(true);
    setRecipe("");
    setStructuredRecipe(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ingredients: items })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Recipe generation failed");
      }

      const generated = data.recipe;
      setStructuredRecipe(generated);
      setRecipe(
        `${generated.title}\n\nIngredients:\n` +
        generated.ingredients.map(item => `- ${item}`).join("\n") +
        "\n\nInstructions:\n" +
        generated.instructions.map((step, i) => `${i + 1}. ${step}`).join("\n")
      );
      setShowPopup(true);
    } catch (error) {
      alert(error.message || "Could not generate recipe");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveRecipe() {
    if (!recipe || !structuredRecipe) return;

    const parsedRecipe = structuredRecipe;

    if (
      !parsedRecipe.title ||
      parsedRecipe.ingredients.length === 0 ||
      parsedRecipe.instructions.length === 0
    ) {
      alert("Could not read the recipe format. Please generate it again.");
      return;
    }

    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(parsedRecipe)
      });

      if (response.status === 401) {
        alert("Your session has expired. Please log in again.");
        return;
      }

      if (!response.ok) {
        throw new Error("Could not save recipe");
      }

      alert("Recipe saved successfully!");
    } catch {
      alert("Could not save recipe. Please try again.");
    }
  }

  function parseRecipe(text) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

    let title = "";
    let ingredients = [];
    let instructions = [];
    let mode = "";

    for (let line of lines) {
      if (line.toLowerCase().includes("recipe")) continue;

      if (!title) {
        title = line;
        continue;
      }

      if (line.toLowerCase().includes("ingredients")) {
        mode = "ingredients";
        continue;
      }

      if (line.toLowerCase().includes("instructions")) {
        mode = "instructions";
        continue;
      }

      if (mode === "ingredients") {
        ingredients.push(line.replace(/^[-*•]/, "").trim());
      }

      if (mode === "instructions") {
        instructions.push(line.replace(/^\d+\./, "").trim());
      }
    }

    return { title, ingredients, instructions };
  }

  return (
    <>
      <Header />

      <div className="App">
        <h2 className="header">Recipe Genie</h2>

        <div className="input-area">
          <label style={{ fontSize: "20px", fontWeight: "600", textAlign: "left" }}>
            Add ingredients
          </label>

          <input
            value={ingredient}
            onChange={handleChange}
            onKeyDown={(e) => e.key === "Enter" && handleAddIngredient()}
            placeholder="Add an ingredient"
          />

          <div className="optional-inputs" style={{ display: "none" }}>
            <div>
              <label>Calories (kcal)</label>
              <input
                type="number"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="e.g. 500"
              />
            </div>
            <div>
              <label>Protein (g)</label>
              <input
                type="number"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="e.g. 20"
              />
            </div>
          </div>

          <div className="button-row">
            <button className="Add" onClick={handleAddIngredient}>
              Add
            </button>
            <button onClick={handleRemoveLast} disabled={items.length === 0}>
              ⛔ Remove Last
            </button>
            <button onClick={handleResetList} disabled={items.length === 0}>
              🔁 Reset
            </button>
          </div>
        </div>

        {items.length > 0 && (
          <div className="ingredient-list">
            <h4>Ingredients Added:</h4>
            <ul>
              {items.map((item, index) => (
                <li key={index}>✧ {item}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          className="Submit"
          onClick={handleFindMatches}
          disabled={items.length === 0 || findingMatches}
        >
          {findingMatches ? "Finding matches..." : "Find Saved Matches"}
        </button>

        {recommendationError && <p>{recommendationError}</p>}

        {recommendations && (
          <div className="recipe-box">
            <h3>Saved recipe matches</h3>
            {recommendations.length === 0 ? (
              <p>No exact ingredient matches found.</p>
            ) : (
              <ul>
                {recommendations.map(({ recipe: saved, match }) => (
                  <li key={saved._id}>
                    <strong>{saved.title}</strong>
                    {" — "}{Math.round(match.score * 100)}% matched
                    {match.missing.length > 0 &&
                      `; missing: ${match.missing.join(", ")}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          className="Submit"
          onClick={handleGetRecipe}
          disabled={items.length === 0}
        >
          Get AI Recipe
        </button>

        {loading && <p>⏳ Generating recipe...</p>}

        {showPopup && (
          <div className="modal-overlay">
            <div className="modal">
              <button className="close-btn" onClick={() => setShowPopup(false)}>
                Close
              </button>

              {/* Save button moved LEFT of Copy and same size */}
              <button className="save-btn" onClick={handleSaveRecipe}>
                Save
              </button>

              <button className="copy-btn" onClick={handleCopyRecipe}>
                Copy
              </button>

              <div className="modal-content">
                <h3>🍽️ Recipe</h3>
                <pre style={{ whiteSpace: "pre-wrap", textAlign: "left" }}>
                  {recipe}
                </pre>
              </div>
            </div>
          </div>
        )}

        {recipe && !showPopup && (
          <div className="recipe-box">
            <h3>🍽️ Recipe:</h3>
            <pre style={{ whiteSpace: "pre-wrap", textAlign: "left" }}>
              {recipe}
            </pre>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}
