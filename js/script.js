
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


function setupPasswordToggle(toggleBtnId, inputId) {
  const toggleBtn = document.getElementById(toggleBtnId);
  const passwordInput = document.getElementById(inputId);
  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', function() {
      if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleBtn.style.opacity = '1'; 
      } else {
        passwordInput.type = 'password';
        toggleBtn.style.opacity = '0.6';
      }
    });
  }
}
setupPasswordToggle('toggleBtn1', 'passwordInput');
setupPasswordToggle('toggleBtn2', 'confirmPasswordInput');
setupPasswordToggle('toggleBtn3', 'passwordInput3');