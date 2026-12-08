# RecipeBox

This project includes client and server folders, we suggest having two git bash terminals open at the same time to run this project. 

## Node setup
**This project already includes all the necessary dependencies, but should they not be included, follow these steps.**

1. Open a new git bash terminal
2. cd into RecipeBox/client and run the following commands
    npm init -y
    npm install react react-dom
    npm install -D vite @vitejs/plugin-react
3. cd into RecipeBox/server and run the following commands
    npm init -y
    npm install express mongodb
    npm install -D nodemon
6. In package.json in BOTH client and server files, "type" in package.json to "type": "module" because we use .mjs files
5. Follow the "How to run this project" directions to run both the server and client 

## How to run this project

SERVER SIDE TERMINAL DIRECTIONS

1. open a new git bash terminal and cd into RecipeBox/server
2. type "npm run dev" into the terminal to open the connection to the Mongo database that contains the recipes and saved_recipes collections. 

CLIENT SIDE TERMINAL DIRECTIONS

1. Open a new git bash terminal and cd into RecipeBox/client
2. type "npm run dev" into the terminal to start the vite server