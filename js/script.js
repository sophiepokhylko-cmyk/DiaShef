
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


const targetBtn = document.querySelector('.btn.btn-1');
if (targetBtn) {
    targetBtn.addEventListener('click', function(e) {
        const targetElement = document.querySelector('header.categories'); 
        if (targetElement) {
            targetElement.scrollIntoView({
                behavior: 'smooth', 
                block: 'start'      
            });
        }
    });
}



document.addEventListener('click', function(e) {
    const popularBtn = e.target.closest('.popularindexhtml');
    if (popularBtn) {
        e.preventDefault();
        window.scrollBy({
            top: -300, 
            left: 0,
            behavior: 'smooth' 
        });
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



window.addEventListener('scroll', function() {
    const header = document.querySelector('.top');
    if (window.scrollY > 100) {
        header.classList.add('scrolled');
    } else {
        header.classList.remove('scrolled');
    }
});
