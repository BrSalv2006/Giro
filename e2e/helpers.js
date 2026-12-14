import { expect } from "@playwright/test";

// Inicia sessão no formulário de login e aguarda redirecionamento para o painel
export async function loginAs(page, email, password = "Password123!") {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Palavra-passe" }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}
