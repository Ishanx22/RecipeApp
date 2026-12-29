import { useEffect, useState } from "react";
import Footer from "../components/Footer";
import Header from "../components/Header";

function SavedRecipes() {
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecipes() {
      try {
        const response = await fetch("/api/recipes", {
          credentials: "same-origin",
          signal: controller.signal
        });

        if (!response.ok) throw new Error("Could not load recipes");

        const data = await response.json();
        setSavedRecipes(data.recipes);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError("Could not load recipes. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadRecipes();
    return () => controller.abort();
  }, []);

  return (
    <>
      <Header />
      <div style={{ padding: "20px" }}>
        <h1 style={{ fontSize: "48px"}}>
            Saved Recipes
        </h1>
        <br/>
        <p style={{ maxWidth: "700px", margin: "0 auto", fontSize: "1.2rem" }}>
  All your favorite recipes in one place — saved for quick access whenever you want to cook something you love.
</p>

        {loading ? (
          <p>Loading recipes...</p>
        ) : error ? (
          <p>{error}</p>
        ) : savedRecipes.length === 0 ? (
          <p>No saved recipes yet.</p>
        ) : (
          savedRecipes.map((recipe, index) => (
            <div
              key={recipe._id}
              style={{
                marginBottom: "20px",
                padding: "2rem",
                textAlign: "left",
                background: "rgba(255, 255, 255, 0.08)",
                borderRadius: "1rem",
                margin: "2rem auto",
                maxWidth: "800px",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                border: "1px solid rgba(255, 255, 255, 0.15)"
              }}
            >
              <h3 style={{ fontWeight: "700", fontSize: "28px" }}>
                {recipe.title}
              </h3>

              <h4 style={{ fontWeight: "600", fontSize: "20px", marginTop: "1rem" ,marginBottom:"0.5rem"}}>
                Ingredients:
              </h4>
              <ul>
                {recipe.ingredients.map((ing, i) => (
                  <li key={i}> {ing}</li>
                ))}
              </ul>

              <h4 style={{ fontWeight: "600", fontSize: "20px", marginTop: "1rem",marginBottom:"0.5rem"}}>
                Instructions:
              </h4>
              <ol>
                {recipe.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          ))
        )}
      </div>
      <Footer/>
    </>
  );
}

export default SavedRecipes;
