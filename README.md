# RecipeBox

A full-stack web app that answers "What can I cook with what's already in my kitchen?" Enter the ingredients you have, find matching recipes ranked by how many you already own, then save recipes to your own collection and adjust their ingredients.

Built by Group 10 for HCDD 411.

## Features

- **Pantry search:** add ingredients one at a time and get matching recipes, best matches first, with a "You have X of Y ingredients" count
- **Search by name:** filter the recipe list by recipe name
- **Save recipes:** save a copy of any recipe to a personal Saved Recipes list (no duplicates per user)
- **Edit saved copies:** change ingredient names and amounts on your saved copy without touching the original recipe
- **Remove recipes:** delete a saved recipe at any time
- **Dynamic UI:** pantry list, match counts, the saved-recipes drawer and the inline editor all update instantly without page reloads

## Tech Stack

- **Front end:** React 19, Vite, JavaScript, CSS
- **Back end:** Node.js, Express 5
- **Database:** MongoDB Atlas (MongoDB Node.js driver)
- **API style:** REST with JSON

## How It Works

```
React (Vite, port 5174)  →  Express API (port 3000)  →  MongoDB Atlas
        fetch() + proxy          MongoDB driver
```

1. The React app sends `fetch` requests, and Vite's dev proxy forwards `/recipes` and `/saved_recipes` to Express.
2. Express validates the request and uses the MongoDB driver to read or write Atlas.
3. The result returns as JSON, and React stores it in state and re-renders.

## Database

Database `hcdd411_recipeBoxDB` with three collections:

| Collection | Purpose |
|---|---|
| `recipes` | Starting recipe data (`server/recipes.json`) |
| `saved_recipes` | Each user's saved copies, keyed by `userId` |
| `counters` | Sequential numeric IDs for saved recipes |

## API Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/recipes` | All recipes (optional `?ingredients=chicken,eggs` returns ranked matches) |
| GET | `/recipes/:id` | One recipe by ID |
| GET | `/saved_recipes/:userId` | All recipes saved by a user |
| POST | `/saved_recipes/:userId` | Save an existing recipe (`{ "recipeId": 2 }`) or create a new one |
| PATCH | `/saved_recipes/:userId/:id` | Update only the ingredients of a saved recipe |
| DELETE | `/saved_recipes/:userId/:id` | Remove a saved recipe |

## Getting Started

**Requirements:** Node.js 24 or newer and a MongoDB Atlas cluster.

1. Import the `recipes` array from `server/recipes.json` into the `recipes` collection of your database.
2. Add your Atlas connection string in `server/server.mjs`. Do not commit real credentials.
3. Start the server:
   ```bash
   cd server
   npm install
   npm run dev
   ```
4. Start the client in a second terminal:
   ```bash
   cd client
   npm install
   npm run dev
   ```
5. Open http://127.0.0.1:5174

Optional: run `npm run check` in `server/` to test the Atlas connection.

## Project Structure

```
RecipeBox/
├── client/                    # React front end (Vite)
│   ├── src/
│   │   ├── App.jsx            # React UI and state
│   │   ├── main.jsx           # App entry point
│   │   └── style.css          # Styling
│   ├── index.html
│   ├── vite.config.js         # Dev server + proxy to Express
│   ├── package.json
│   └── README.md
└── server/                    # Express API + MongoDB access
    ├── server.mjs             # Routes and database logic
    ├── check-connection.mjs   # Atlas connection test
    ├── recipes.json           # Starter recipe data
    ├── package.json
    └── .gitignore
```

## Future Improvements

- Form for creating your own recipes (the API already supports it)
- Use the server's ranked ingredient search from the UI
- User login instead of a typed User ID
