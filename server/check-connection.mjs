// Import the official driver so this connection check can communicate with MongoDB.
import { MongoClient } from "mongodb";

// Identify the Atlas server and the database user's credentials.
const uri =
  "mongodb+srv://recipebox_user:recipebox123@classroom.igotqub.mongodb.net/";

// Create one MongoDB client for this connection check to reuse.
const client = new MongoClient(uri);

// Select the database containing our collections; this does not insert data.
const database = client.db("hcdd411_recipeBoxDB");

// connect() returns a Promise; .then() runs after the connection succeeds.
client.connect()
  .then(() => {
    // A ping asks Atlas to respond without reading or changing documents.
    // Return the Promise so the next callback waits for that response.
    return database.command({ ping: 1 });
  })
  .then(() => {
    // This callback runs after Atlas answers the ping successfully.
    console.log("check-connection.mjs: Atlas connection to RecipeBox Database succeeded.");
  })
  .catch((error) => {
    // .catch() handles connection or ping failures without printing the URI.
    console.error("check-connection.mjs: Connection failed:", error.message);
    // Mark this check as unsuccessful.
    process.exitCode = 1;
  })
  .finally(() => {
    // .finally() runs after success or failure; close() returns a Promise.
    // Return it so this check waits for its connection to close.
    console.log("check-connection.mjs: Connection check finished.");
    return client.close();
  });
