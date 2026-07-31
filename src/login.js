import { initHeaderAuth, initLoginPage } from "./auth.js";

const header = initHeaderAuth();
const loginPage = initLoginPage();

window.addEventListener("auth-state-changed", () => {
  header.refresh();
  loginPage.refresh();
});
