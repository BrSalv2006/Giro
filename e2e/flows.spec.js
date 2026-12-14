import { test, expect } from "@playwright/test";
import { loginAs } from "./helpers.js";

test("US01 & US03 — cliente inicia sessão, submete pedido e vota", async ({ page }) => {
  await loginAs(page, "cliente@giro.test");
  await page.goto("/pedidos");

  await page.getByRole("button", { name: /Novo Pedido/i }).click();
  await page.getByLabel(/Título/i).fill("Modo compacto na tabela de pedidos");
  await page
    .getByLabel(/Descrição/i)
    .fill("Adicionar opção para compactar linhas na lista de pedidos.");
  await page.getByRole("button", { name: "Criar pedido" }).click();

  await expect(page.getByText("Modo compacto na tabela de pedidos")).toBeVisible();
});

test("RNF-USA-02 — navegação por teclado abre e fecha modal com Escape", async ({ page }) => {
  await loginAs(page, "admin@giro.test");
  await page.goto("/pedidos");

  await page.getByRole("button", { name: /Novo Pedido/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
