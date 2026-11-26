const likeImages = document.querySelectorAll('.likeImg');
likeImages.forEach(img => {
    img.addEventListener('click', () => {

        const recipeCard = img.closest('.recipe-card');

        const recipeId = recipeCard.dataset.recipeId;

        console.log('ID рецепту:', recipeId);

    });
});


const emptyHeart = 'img/уподобане 1.png'; 
const filledHeart = 'img/уподобане заповнене.png'; 
likeImages.forEach(img => {
    let isLiked = false;
    img.addEventListener('click', (event) => {
        event.preventDefault(); 
        isLiked = !isLiked;
        if (isLiked) {
            img.src = filledHeart;
        } else {
            img.src = emptyHeart;
        }
    });
});

const rememberBtn = document.getElementById('remember-btn');


if (rememberBtn && checkboxImg) {
    rememberBtn.addEventListener('click', function () {
        if (checkboxImg.src.includes('Прапорець 2.png')) {
            checkboxImg.src = '../img/Прапорець.png';
        } else {
            checkboxImg.src = '../img/Прапорець 2.png';
        }
    });
}

document.addEventListener('DOMContentLoaded', function () {
    
    if (removeBtn) {
        removeBtn.addEventListener('click', function () {
            inputs.forEach(input => input.value = '');
            photoPreview.src = '';

            previewContainer.style.display = 'none';
            uploadBox.style.display = 'inline-block';
            changeBox.style.display = 'none';
        });
    }

});
    const inputs = document.querySelectorAll('.photo-input');
    const uploadBox = document.getElementById('upload-box');
    const recipeCards = document.querySelectorAll(".recipe-card");

recipeCards.forEach(card => {
    const recipeCards = document.querySelectorAll(".recipe-card");

console.log("Карток знайдено:", recipeCards.length);



recipeCards.forEach(card => {
    card.addEventListener("click", function (event) {
        if (event.target.closest(".likepopular")) return;
        const recipeId = this.dataset.recipeId;
        console.log("ID картки:", recipeId);
        window.location.href = `recipe.html?id=${recipeId}`;
    });
});

    card.addEventListener("click", function (event) {
        if (event.target.closest(".likepopular")) return;
        const recipeId = this.dataset.recipeId;
        window.location.href = `recipe.html?id=${recipeId}`;
    });
});
    

console.log("Карток знайдено:", recipeCards.length);

recipeCards.forEach(card => {
    card.addEventListener("click", function (event) {
       event.preventDefault();
        if (event.target.closest(".likepopular")) {
            return;
        }

        const recipeId = this.dataset.recipeId;
        console.log("ID картки:", recipeId);
        console.log("НАТИСНУТО КАРТКУ:", recipeId);

        window.location.href = `recipe.html?id=${recipeId}`;
    });
});


const STORAGE_KEY = 'diaShefFavorites';
let favorites = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
likeImages.forEach(img => {
    const recipeCard = img.closest('.recipe-card');
    const recipeId = recipeCard.dataset.recipeId;
    img.src = favorites.includes(recipeId)
        ? filledHeart
        : emptyHeart;

    img.addEventListener('click', () => {

        if (favorites.includes(recipeId)) {
            favorites = favorites.filter(id => id !== recipeId);
        } else {
            favorites.push(recipeId);
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
        img.src = favorites.includes(recipeId)
            ? filledHeart
            : emptyHeart;

        console.log('Уподобані рецепти:', favorites);
    });
});


 