import Footer from "../components/Footer";
import Header from "../components/Header";

function SavedRecipes() {
  const user = JSON.parse(localStorage.getItem("user")) || {};
  const savedRecipes = user.savedRecipes || [];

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

        {savedRecipes.length === 0 ? (
          <p>No saved recipes yet.</p>
        ) : (
          savedRecipes.map((recipe, index) => (
            <div
              key={index}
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
