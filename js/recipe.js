const params = new URLSearchParams(window.location.search);
const recipeId = params.get("id");

fetch(`http://127.0.0.1:8000/recipes/${recipeId}`)
    .then(response => response.json())
    .then(recipe => {
        document.getElementById("recipeTitle").textContent = recipe.title;
        document.getElementById("recipePhoto").src = recipe.photo;
        document.getElementById("recipeDescription").textContent = recipe.description;
    })
    .catch(error => {
        console.error("Помилка:", error);
    });