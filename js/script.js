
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


document.addEventListener("DOMContentLoaded", () => {
  const flags = document.querySelectorAll(".categoriesfoodcontainer img");
  flags.forEach(img => {
    img.addEventListener("click", (event) => {
      event.preventDefault(); 
      const currentSrc = img.getAttribute("src");
      if (currentSrc.includes("Прапорець 2.png")) {
        img.setAttribute("src", "img/Прапорець.png");
      } else {
        img.setAttribute("src", "img/Прапорець 2.png");
      }
    });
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

const targetBtn2 = document.querySelector('.categoriesbuttonmain');

if (targetBtn2) {
    targetBtn2.addEventListener('click', function(e) {
        const targetElement = document.querySelector('header.categories'); 
        if (targetElement) {
            targetElement.scrollIntoView({
                behavior: 'smooth', 
                block: 'start'      
            });
        }
    });
}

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