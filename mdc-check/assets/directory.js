const drawer = document.getElementById("site-directory");
const trigger = document.querySelector(".dir-tab");
trigger.addEventListener("click", () => {
  drawer.showModal();
  trigger.setAttribute("aria-expanded", "true");
});
drawer.querySelector("button").addEventListener("click", () => drawer.close());
drawer.addEventListener("click", event => {
  if (event.target === drawer && event.clientX >= drawer.getBoundingClientRect().right) drawer.close();
});
drawer.addEventListener("close", () => {
  trigger.setAttribute("aria-expanded", "false");
  trigger.focus();
});
