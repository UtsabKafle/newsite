import { AppController } from "./app/app-controller.js";

const root = document.querySelector("#app");
const app = new AppController(root);

app.init().then(() => {
  globalThis.NexoraVisualProgramming = app;
}).catch((error) => {
  console.error(error);
  const main = document.createElement("main");
  main.className = "nx-startup-error";
  const heading = document.createElement("h1");
  heading.textContent = "Visual Programming could not start";
  const message = document.createElement("p");
  message.textContent = String(error?.message ?? error);
  main.append(heading, message);
  root.replaceChildren(main);
});
