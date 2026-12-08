// Import Express to create the HTTP server and register its routes.
import express from "express";

import { MongoClient, ObjectId } from "mongodb";

// Identify the Atlas server and the database user's credentials.
const uri =
  "mongodb+srv://recipebox_user:recipebox123@classroom.igotqub.mongodb.net/";

// Create one MongoDB client for this connection check to reuse.
const client = new MongoClient(uri);

// Select the database containing our collections; this does not insert data.
const database = client.db("hcdd411_recipeBoxDB");

// Parse either a sequential integer _id or a legacy 24-character ObjectId.
function parseSavedRecipeId(rawId) {
  const numericId = Number(rawId);
  if (Number.isInteger(numericId) && numericId >= 1) {
    return numericId;
  }
  if (typeof rawId === "string" && /^[0-9a-fA-F]{24}$/.test(rawId)) {
    return new ObjectId(rawId);
  }
  return null;
}

// Reserve the next sequential integer _id for saved_recipes.
async function getNextSavedRecipeId() {
  const counter = await database.collection("counters").findOneAndUpdate(
    { _id: "saved_recipes" },
    { $inc: { nextSavedRecipeId: 1 } },
    { returnDocument: "before", upsert: true }
  );

  // If the counter document didn't exist yet, upsert created it; start at 1.
  if (!counter || typeof counter.nextSavedRecipeId !== "number") {
    await database.collection("counters").updateOne(
      { _id: "saved_recipes" },
      { $set: { nextSavedRecipeId: 2 } }
    );
    return 1;
  }

  return counter.nextSavedRecipeId;
}

// Copy one recipe from the recipes collection into a user's saved recipes.
async function saveRecipe(userId, recipeId) {
  const recipe = await database.collection("recipes").findOne({ _id: recipeId });

  // undefined tells the route to send 404.
  if (!recipe) {
    return undefined;
  }

  // Don't save the same recipe twice for the same user.
  const alreadySaved = await database.collection("saved_recipes").findOne({
    userId: userId,
    recipe_id: recipeId,
  });
  if (alreadySaved) {
    return { savedRecipe: alreadySaved, created: false };
  }

  // Assign the next sequential numeric _id instead of a 24-character ObjectId.
  const nextId = await getNextSavedRecipeId();

  const savedRecipe = {
    _id: nextId,
    userId: userId,
    recipe_id: recipe._id,
    name: recipe.name,
    description: recipe.description,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions,
  };

  await database.collection("saved_recipes").insertOne(savedRecipe);
  console.log("Saved recipe in Atlas with numeric _id:", savedRecipe._id);

  return { savedRecipe: savedRecipe, created: true };
}

// Save a brand-new recipe the user wrote themselves.
async function createSavedRecipe(userId, input) {
  const nextId = await getNextSavedRecipeId();

  const savedRecipe = {
    _id: nextId,
    userId: userId,
    recipe_id: null,
    name: input.name.trim(),
    description: typeof input.description === "string" ? input.description.trim() : "",
    ingredients: input.ingredients.map((item) => ({
      name: item.name.trim().toLowerCase(),
      amount: item.amount.trim(),
    })),
    instructions: input.instructions || [],
  };

  await database.collection("saved_recipes").insertOne(savedRecipe);
  console.log("Created saved recipe in Atlas with numeric _id:", savedRecipe._id);

  return savedRecipe;
}

// Create the Express application.
const app = express();

// Parse incoming JSON text into request.body before the routes run.
app.use(express.json());

// GET /recipes returns every recipe.
// GET /recipes?ingredients=chicken,eggs ranks recipes by how many of those ingredients they use.
app.get("/recipes", (request, response) => {
  const ingredientsText = request.query.ingredients;

  // No ingredients supplied: return all recipes.
  if (!ingredientsText) {
    database.collection("recipes")
      .find({})
      .toArray()
      .then((recipes) => {
        response.status(200);
        response.json(recipes);
      })
      .catch((error) => {
        console.error("Could not read recipes in Atlas:", error.message);
        response.status(500);
        response.json({ error: "Internal Server Error" });
      });
    return;
  }

  // "Chicken, Eggs" -> ["chicken", "eggs"]; lowercase to match the stored names.
  const have = ingredientsText
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item !== "");

  if (have.length === 0) {
    response.status(400);
    response.json({ error: "Supply at least one ingredient." });
    return;
  }

  // Compare each recipe's ingredient names with the user's list.
  database.collection("recipes")
    .aggregate([
      {
        $addFields: {
          matched: { $setIntersection: ["$ingredients.name", { $literal: have }] },
          missing: { $setDifference: ["$ingredients.name", { $literal: have }] },
          totalIngredients: { $size: "$ingredients" },
        },
      },
      {
        $addFields: {
          matchCount: { $size: "$matched" },
          missingCount: { $size: "$missing" },
        },
      },
      // Drop recipes that share no ingredients with the user.
      { $match: { matchCount: { $gt: 0 } } },
      // Most matches first; ties go to the recipe missing the fewest ingredients.
      { $sort: { matchCount: -1, missingCount: 1 } },
    ])
    .toArray()
    .then((recipes) => {
      response.status(200);
      response.json(recipes);
    })
    .catch((error) => {
      console.error("Could not match recipes in Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// GET /recipes/:id returns one recipe by its numeric _id.
app.get("/recipes/:id", (request, response) => {
  const id = Number(request.params.id);

  if (!Number.isInteger(id) || id < 1) {
    response.status(400);
    response.json({ error: "Recipe id must be a positive integer." });
    return;
  }

  database.collection("recipes")
    .findOne({ _id: id })
    .then((recipe) => {
      if (!recipe) {
        response.status(404);
        response.json({ error: "Recipe not found." });
        return;
      }
      response.status(200);
      response.json(recipe);
    })
    .catch((error) => {
      console.error("Could not read recipe in Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// POST /saved_recipes/:userId
// Body { "recipeId": 2 } saves a copy of an existing recipe.
// Body { "name": "...", "ingredients": [...] } creates the user's own recipe.
app.post("/saved_recipes/:userId", (request, response) => {
  const userId = request.params.userId.trim();
  const input = request.body || {};

  // Case 1: saving an existing recipe.
  if (input.recipeId !== undefined) {
    const recipeId = Number(input.recipeId);

    if (!Number.isInteger(recipeId) || recipeId < 1) {
      response.status(400);
      response.json({ error: "recipeId must be a positive integer." });
      return;
    }

    saveRecipe(userId, recipeId)
      .then((result) => {
        if (!result) {
          response.status(404);
          response.json({ error: "Recipe not found." });
          return;
        }
        // 201 = newly saved; 200 = it was already in their saved recipes.
        response.status(result.created ? 201 : 200);
        response.json(result.savedRecipe);
      })
      .catch((error) => {
        console.error("Could not save recipe in Atlas:", error.message);
        response.status(500);
        response.json({ error: "Internal Server Error" });
      });
    return;
  }

  // Case 2: creating a new recipe. Validate before saving.
  if (typeof input.name !== "string" || !input.name.trim()) {
    response.status(400);
    response.json({ error: "Name must be nonblank text." });
    return;
  }

  const ingredientsValid =
    Array.isArray(input.ingredients) &&
    input.ingredients.length > 0 &&
    input.ingredients.every(
      (item) =>
        item &&
        typeof item.name === "string" &&
        item.name.trim() &&
        typeof item.amount === "string" &&
        item.amount.trim()
    );

  if (!ingredientsValid) {
    response.status(400);
    response.json({
      error: "Ingredients must be a nonempty list of { name, amount } text.",
    });
    return;
  }

  if (
    input.instructions !== undefined &&
    (!Array.isArray(input.instructions) ||
      !input.instructions.every((step) => typeof step === "string"))
  ) {
    response.status(400);
    response.json({ error: "Instructions must be a list of text steps." });
    return;
  }

  createSavedRecipe(userId, input)
    .then((savedRecipe) => {
      response.status(201);
      response.json(savedRecipe);
    })
    .catch((error) => {
      console.error("Could not create saved recipe in Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// GET /saved_recipes/:userId returns every recipe this user has saved or created.
app.get("/saved_recipes/:userId", (request, response) => {
  const userId = request.params.userId.trim();

  // Only this user's documents, newest first.
  database.collection("saved_recipes")
    .find({ userId: userId })
    .sort({ _id: -1 })
    .toArray()
    .then((savedRecipes) => {
      // 200 even if empty: a user with nothing saved is not an error.
      response.status(200);
      response.json(savedRecipes);
    })
    .catch((error) => {
      console.error("Could not read saved recipes in Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// DELETE /saved_recipes/:userId/:id removes one of this user's saved recipes.
app.delete("/saved_recipes/:userId/:id", (request, response) => {
  const userId = request.params.userId.trim();
  const id = parseSavedRecipeId(request.params.id);

  if (id === null) {
    response.status(400);
    response.json({ error: "Invalid saved recipe id." });
    return;
  }

  database.collection("saved_recipes")
    .deleteOne({ _id: id, userId: userId })
    .then((result) => {
      if (result.deletedCount === 0) {
        response.status(404);
        response.json({ error: "Saved recipe not found." });
        return;
      }

      console.log("Deleted saved recipe from Atlas:", id);
      response.status(204);
      response.end();
    })
    .catch((error) => {
      console.error("Could not delete saved recipe from Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// PATCH /saved_recipes/:userId/:id changes ONLY the ingredients of one of this user's saved recipes.
// Never modifies the main "recipes" collection.
app.patch("/saved_recipes/:userId/:id", (request, response) => {
  const userId = request.params.userId.trim();
  const id = parseSavedRecipeId(request.params.id);
  const input = request.body || {};

  if (id === null) {
    response.status(400);
    response.json({ error: "Invalid saved recipe id." });
    return;
  }

  // Reject attempts to edit fields other than ingredients.
  const allowedKeys = ["ingredients"];
  const extraKeys = Object.keys(input).filter((key) => !allowedKeys.includes(key));
  if (extraKeys.length > 0) {
    response.status(400);
    response.json({ error: "Only ingredients can be edited on saved recipes." });
    return;
  }

  const ingredientsValid =
    Array.isArray(input.ingredients) &&
    input.ingredients.length > 0 &&
    input.ingredients.every(
      (item) =>
        item &&
        typeof item.name === "string" &&
        item.name.trim() &&
        typeof item.amount === "string" &&
        item.amount.trim()
    );

  if (!ingredientsValid) {
    response.status(400);
    response.json({
      error: "Ingredients must be a nonempty list of { name, amount } text.",
    });
    return;
  }

  // Lowercase names so they stay consistent with the recipes collection.
  const updatedIngredients = input.ingredients.map((item) => ({
    name: item.name.trim().toLowerCase(),
    amount: item.amount.trim(),
  }));

  // Match both _id AND userId inside "saved_recipes" only.
  const filter = { _id: id, userId: userId };

  database.collection("saved_recipes")
    .updateOne(filter, { $set: { ingredients: updatedIngredients } })
    .then((result) => {
      if (result.matchedCount === 0) {
        return undefined;
      }
      console.log("Updated ingredients in saved_recipes for id:", id);
      return database.collection("saved_recipes").findOne(filter);
    })
    .then((updatedRecipe) => {
      if (!updatedRecipe) {
        response.status(404);
        response.json({ error: "Saved recipe not found." });
        return;
      }
      response.status(200);
      response.json(updatedRecipe);
    })
    .catch((error) => {
      console.error("Could not update saved recipe in Atlas:", error.message);
      response.status(500);
      response.json({ error: "Internal Server Error" });
    });
});

// Express uses four parameters to recognize an error-handling callback.
// This handles invalid incoming JSON before a route can read request.body.
app.use((error, request, response, next) => {
  // A malformed JSON request body is invalid client input, not a database failure.
  if (error.status === 400) {
    response.status(400);
    response.json({ error: "Request body must contain valid JSON." });
    // Stop so this request does not also receive the 500 response below.
    return;
  }

  // Report other unexpected Express failures with 500 and a JSON error.
  console.error("Express request failed:", error.message);
  response.status(500);
  response.json({ error: "Internal Server Error" });
});

// connect() returns a Promise; start Express only after Atlas accepts the connection.
client.connect()
  .then(() => {
    // app.listen() starts accepting local HTTP requests on port 3000.
    app.listen(3000, "127.0.0.1", () => {
      // This callback runs once the server is ready for requests.
      console.log("RecipeBox server running at http://127.0.0.1:3000");
    });
  })
  .catch((error) => {
    // A connection failure reaches .catch(); do not start a server that cannot save.
    // Report the error type without displaying the private connection string.
    console.error("server.mjs: Atlas connection failed (" + error.name + ").");
    process.exitCode = 1;
  });