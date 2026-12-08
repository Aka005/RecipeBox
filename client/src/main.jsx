// Import React and createRoot so React can display the application in the page.
import React from "react";
import { createRoot } from "react-dom/client";

// Import the App component that describes the commerce page.
import App from "./App.jsx";

// Attach React to the root element in index.html and display App there.
const root = createRoot(document.getElementById("root"));
root.render(<App />);
