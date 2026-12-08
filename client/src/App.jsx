// Import React and the hooks used to store data and load it when the page opens.
import React, { useEffect, useState } from "react";
import "./style.css";

// Display recipes returned by the existing server.
function App() {
  // Keep the recipes so React can update the displayed list.
  const [recipes, setRecipes] = useState([]);

  const [name, setName] = useState("");
  const [results, setResults] = useState([]);
  const [ingredientInput, setIngredientInput] = useState("");
  const [ingredientList, setIngredientList] = useState([]);

  // Saved recipes state & bottom tab toggle
  const [userId, setUserId] = useState("demo_user");
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [showSavedTab, setShowSavedTab] = useState(false);
  const [savedStatus, setSavedStatus] = useState("");

  // Ingredient-only editing state for saved_recipes
  const [editingSavedId, setEditingSavedId] = useState(null);
  const [editIngredients, setEditIngredients] = useState([]);
  const [newEditName, setNewEditName] = useState("");
  const [newEditAmount, setNewEditAmount] = useState("");

  // Keep the request status and error message so the user can see what happened.
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Request the current recipe list from the server.
  function loadRecipes() {
    setLoading(true);
    setLoadError("");

    let requestSucceeded = false;

    fetch("/recipes", {
      method: "GET",
    })
      .then((response) => {
        console.log("GET /recipes status:", response.status);
        requestSucceeded = response.ok;
        return response.json();
      })
      .then((data) => {
        if (!requestSucceeded) {
          throw new Error(data.error || "Could not load recipes.");
        }

        console.log("Recipes received:", data);
        setRecipes(data);
      })
      .catch((error) => {
        console.error("GET /recipes request failed:", error.message);
        setLoadError(error.message);
      })
      .finally(() => {
        console.log("GET /recipes request finished.");
        setLoading(false);
      });
  }

  // Load this user's saved recipes from GET /saved_recipes/:userId
  function loadSavedRecipes() {
    if (!userId.trim()) return;

    fetch(`/saved_recipes/${encodeURIComponent(userId.trim())}`, {
      method: "GET",
    })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load saved recipes.");
        return response.json();
      })
      .then((data) => {
        setSavedRecipes(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        setSavedStatus(error.message);
      });
  }

  // Save a recipe copy into saved_recipes via POST /saved_recipes/:userId
  function handleSaveRecipe(recipeId) {
    setSavedStatus("");

    fetch(`/saved_recipes/${encodeURIComponent(userId.trim())}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipeId }),
    })
      .then((response) =>
        response
          .json()
          .then((data) => ({ ok: response.ok, status: response.status, data }))
      )
      .then(({ ok, status, data }) => {
        if (!ok) {
          throw new Error(data.error || "Could not save recipe.");
        }
        setSavedStatus(
          status === 201
            ? `Saved "${data.name}" to your Saved Recipes!`
            : `"${data.name}" is already in your Saved Recipes.`
        );
        loadSavedRecipes();
      })
      .catch((error) => {
        setSavedStatus(error.message);
      });
  }

  // Remove a saved recipe via DELETE /saved_recipes/:userId/:id
  function handleDeleteSavedRecipe(savedId) {
    setSavedStatus("");

    fetch(
      `/saved_recipes/${encodeURIComponent(userId.trim())}/${encodeURIComponent(savedId)}`,
      { method: "DELETE" }
    )
      .then(async (response) => {
        if (!response.ok && response.status !== 204) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Could not remove saved recipe.");
        }
        setSavedRecipes((prev) =>
          prev.filter((item) => String(item._id) !== String(savedId))
        );
        if (String(editingSavedId) === String(savedId)) {
          setEditingSavedId(null);
        }
        setSavedStatus("Removed recipe from your Saved Recipes.");
        loadSavedRecipes();
      })
      .catch((error) => {
        setSavedStatus(error.message);
      });
  }

  // Start editing ONLY the ingredients of a saved recipe
  function startEditingIngredients(saved) {
    setSavedStatus("");
    setEditingSavedId(saved._id);
    setEditIngredients(
      Array.isArray(saved.ingredients)
        ? saved.ingredients.map((ing) => ({ name: ing.name, amount: ing.amount }))
        : []
    );
    setNewEditName("");
    setNewEditAmount("");
  }

  // Update amount or name of an existing ingredient row
  function handleEditIngredientField(index, field, value) {
    setEditIngredients((prev) =>
      prev.map((ing, i) => (i === index ? { ...ing, [field]: value } : ing))
    );
  }

  // Remove an ingredient row while editing
  function handleRemoveEditIngredient(index) {
    setEditIngredients((prev) => prev.filter((_, i) => i !== index));
  }

  // Add a new ingredient row while editing
  function handleAddEditIngredient() {
    if (!newEditName.trim() || !newEditAmount.trim()) return;
    setEditIngredients((prev) => [
      ...prev,
      { name: newEditName.trim(), amount: newEditAmount.trim() },
    ]);
    setNewEditName("");
    setNewEditAmount("");
  }

  // Save ONLY the updated ingredients via PATCH /saved_recipes/:userId/:id
  function handleSaveEditedIngredients(savedId) {
    setSavedStatus("");

    fetch(
      `/saved_recipes/${encodeURIComponent(userId.trim())}/${encodeURIComponent(savedId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: editIngredients }),
      }
    )
      .then((response) =>
        response
          .json()
          .then((data) => ({ ok: response.ok, status: response.status, data }))
      )
      .then(({ ok, data }) => {
        if (!ok) {
          throw new Error(data.error || "Could not update ingredients.");
        }
        setSavedStatus(`Updated ingredients for "${data.name}"!`);
        setEditingSavedId(null);
        loadSavedRecipes();
      })
      .catch((error) => {
        setSavedStatus(error.message);
      });
  }

  // Open or close the Saved Recipes tab at the bottom of the page
  function toggleSavedRecipesTab() {
    const nextState = !showSavedTab;
    setShowSavedTab(nextState);
    if (nextState) {
      loadSavedRecipes();
    }
  }

  // Helper: count how many ingredients in a recipe match ingredientList
  function countPantryMatches(recipe) {
    const recipeIngs = Array.isArray(recipe.ingredients)
      ? recipe.ingredients
      : [];

    const matchingIngredients = recipeIngs.filter((ingredient) => {
      const ingName = (ingredient.name || "").toLowerCase();
      return ingredientList.some((userItem) => ingName.includes(userItem));
    });

    return matchingIngredients.length;
  }

  // Filter recipes using ingredientList
  function userIngredients() {
    if (ingredientList.length === 0) {
      setResults([]);
      return;
    }

    fetch("/recipes", { method: "GET" })
      .then((response) => {
        if (!response.ok) throw new Error("Could not find recipes.");
        return response.json();
      })
      .then((data) => {
        const matches = data.map((recipe) => ({
          ...recipe,
          matchCount: countPantryMatches(recipe),
        }));

        const filteredRecipes = matches
          .filter((recipe) => recipe.matchCount > 0)
          .sort((a, b) => b.matchCount - a.matchCount);

        setResults(filteredRecipes);
      })
      .catch((error) => setLoadError(error.message));
  }

  // Add one typed ingredient to the unordered list
  function addIngredient(event) {
    if (event) event.preventDefault();
    const cleaned = ingredientInput.trim().toLowerCase();

    if (!cleaned || ingredientList.includes(cleaned)) {
      setIngredientInput("");
      return;
    }

    setIngredientList([...ingredientList, cleaned]);
    setIngredientInput("");
  }

  // Remove an ingredient from the list
  function removeIngredient(itemToRemove) {
    setIngredientList(ingredientList.filter((item) => item !== itemToRemove));
  }

  // Run the first GET after React displays the component.
  useEffect(() => {
    loadRecipes();
    loadSavedRecipes();
  }, []);

  // Filter by recipe name
  function searchRecipe() {
    const matches = recipes
      .filter((recipe) =>
        recipe.name.toLowerCase().includes(name.toLowerCase())
      )
      .map((recipe) => ({
        ...recipe,
        matchCount: countPantryMatches(recipe),
      }));

    setResults(matches);
  }

  return (
    <main className={showSavedTab ? "app-main app-main--drawer-open" : "app-main"}>
      <h1>RecipeBox Prototype</h1>

      {/* Top bar with User ID and Saved Recipes toggle button */}
      <div className="user-bar">
        <label htmlFor="userId">User ID: </label>
        <input
          id="userId"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
        />{" "}
        <button type="button" onClick={toggleSavedRecipesTab}>
          {showSavedTab
            ? "Close Saved Recipes"
            : `Saved Recipes (${savedRecipes.length})`}
        </button>
      </div>

      {savedStatus && <p role="status">{savedStatus}</p>}
      {loading && <p role="status">Loading recipes...</p>}
      {loadError && <p role="alert">Error: {loadError}</p>}

      <section>
        <h2>Search Recipes</h2>
        <div>
          <label htmlFor="name">Search Recipes by Name </label>
          <input
            id="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="button" onClick={searchRecipe}>Search</button>
        </div>

        <div>
          <form onSubmit={addIngredient}>
            <label htmlFor="ingredients">Add an Ingredient </label>
            <input
              id="ingredients"
              placeholder="e.g. chicken"
              value={ingredientInput}
              onChange={(event) => setIngredientInput(event.target.value)}
            />
            <button type="submit">Add</button>
          </form>

          {ingredientList.length > 0 && (
            <div>
              <h4>Your Pantry List:</h4>
              <ul>
                {ingredientList.map((item, index) => (
                  <li key={index}>
                    {item}{" "}
                    <button type="button" onClick={() => removeIngredient(item)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button type="button" onClick={userIngredients}>
            Search Recipes with These Ingredients
          </button>
        </div>

        <p role="status">{results.length} recipe matches</p>

        <ul>
          {results.map((recipe) => (
            <li key={recipe._id}>
              <h3>
                Recipe: {recipe.name}{" "}
                <button
                  type="button"
                  onClick={() => handleSaveRecipe(recipe._id)}
                >
                  Save Recipe
                </button>
              </h3>
              {recipe.description && <p>{recipe.description}</p>}

              <section>
                <h4>Ingredients</h4>
                {Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0 ? (
                  <>
                    <ul>
                      {recipe.ingredients.map((ingredient, index) => (
                        <li key={index}>
                          {ingredient.amount} {ingredient.name}
                        </li>
                      ))}
                    </ul>
                    {recipe.matchCount >= 1 ? (
                      <p>
                        You have {recipe.matchCount} of {recipe.ingredients.length} ingredients.
                      </p>
                    ) : (
                      <p>You have no ingredients in this recipe.</p>
                    )}
                  </>
                ) : (
                  <p>No ingredients listed.</p>
                )}
              </section>
            </li>
          ))}
        </ul>
      </section>

      {/* Bottom Saved Recipes Tab / Drawer */}
      <div className="saved-drawer">
        <div className="saved-drawer__header">
          <strong>Saved Recipes ({savedRecipes.length})</strong>
          <button type="button" onClick={toggleSavedRecipesTab}>
            {showSavedTab ? "Hide Tab ▼" : "Open Saved Recipes ▲"}
          </button>
        </div>

        {showSavedTab && (
          <div className="saved-drawer__content">
            {savedRecipes.length === 0 ? (
              <p>No saved recipes yet for "{userId}".</p>
            ) : (
              <ul>
                {savedRecipes.map((saved) => (
                  <li key={saved._id} className="saved-recipe-item">
                    {/* Recipe title & description are read-only */}
                    <strong>{saved.name}</strong>
                    {saved.description ? ` — ${saved.description}` : ""}{" "}

                    {editingSavedId !== saved._id && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditingIngredients(saved)}
                        >
                          Edit Ingredients
                        </button>{" "}
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedRecipe(saved._id)}
                        >
                          Remove
                        </button>
                      </>
                    )}

                    {/* Either show the ingredient editor OR the read-only ingredient list */}
                    {editingSavedId === saved._id ? (
                      <div>
                        <h5>Edit Ingredients (Saved Copy Only)</h5>
                        <ul>
                          {editIngredients.map((ing, idx) => (
                            <li key={idx}>
                              <input
                                aria-label="Amount"
                                placeholder="Amount (e.g. 2 cups)"
                                value={ing.amount}
                                onChange={(e) =>
                                  handleEditIngredientField(idx, "amount", e.target.value)
                                }
                              />{" "}
                              <input
                                aria-label="Ingredient name"
                                placeholder="Ingredient name"
                                value={ing.name}
                                onChange={(e) =>
                                  handleEditIngredientField(idx, "name", e.target.value)
                                }
                              />{" "}
                              <button
                                type="button"
                                onClick={() => handleRemoveEditIngredient(idx)}
                              >
                                Delete
                              </button>
                            </li>
                          ))}
                        </ul>

                        <div>
                          <input
                            placeholder="New amount (e.g. 1 tsp)"
                            value={newEditAmount}
                            onChange={(e) => setNewEditAmount(e.target.value)}
                          />{" "}
                          <input
                            placeholder="New ingredient (e.g. garlic)"
                            value={newEditName}
                            onChange={(e) => setNewEditName(e.target.value)}
                          />{" "}
                          <button type="button" onClick={handleAddEditIngredient}>
                            + Add Ingredient
                          </button>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => handleSaveEditedIngredients(saved._id)}
                          >
                            Save Ingredients
                          </button>{" "}
                          <button
                            type="button"
                            onClick={() => setEditingSavedId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      Array.isArray(saved.ingredients) &&
                      saved.ingredients.length > 0 && (
                        <ul>
                          {saved.ingredients.map((ing, idx) => (
                            <li key={idx}>
                              {ing.amount} {ing.name}
                            </li>
                          ))}
                        </ul>
                      )
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default App;