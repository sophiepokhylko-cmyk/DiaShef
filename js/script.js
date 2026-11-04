
const likeImages = document.querySelectorAll('.likeImg');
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
const checkboxImg = document.getElementById('checkbox-img');
rememberBtn.addEventListener('click', function () {
    if (checkboxImg.src.includes('Прапорець 2.png')) {
        checkboxImg.src = '../img/Прапорець.png';
    } else {
        checkboxImg.src = '../img/Прапорець 2.png';
    }
});


document.addEventListener('DOMContentLoaded', function () {
    const inputs = document.querySelectorAll('.photo-input');
    const uploadBox = document.getElementById('upload-box');
    const changeBox = document.getElementById('change-box');
    const previewContainer = document.getElementById('preview-container');
    const photoPreview = document.getElementById('photo-preview');
    const removeBtn = document.getElementById('remove-photo');

    inputs.forEach(input => {
        input.addEventListener('change', function (event) {
            const file = event.target.files[0];
            if (file) {
                const imageUrl = URL.createObjectURL(file);
                photoPreview.src = imageUrl;

                previewContainer.style.display = 'block';

                uploadBox.style.display = 'none';
                changeBox.style.display = 'inline-block';
            }
        });
    });


    removeBtn.addEventListener('click', function () {
        inputs.forEach(input => input.value = '');
        photoPreview.src = '';

        previewContainer.style.display = 'none';
        uploadBox.style.display = 'inline-block';
        changeBox.style.display = 'none';
    });
});

document.addEventListener("DOMContentLoaded", () => {
    const buttons = document.querySelectorAll('.bottomusernumber');
    buttons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();   
            buttons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
        });
    });
});
