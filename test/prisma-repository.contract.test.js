import { test } from "vitest";
import assert from "node:assert/strict";
import { PrismaRepository } from "../src/server/repositories/prisma.js";

test("PrismaRepository.list forwards where filter, pagination, and composes nome on Utilizador", async () => {
  let receivedArgs = null;
  const prisma = {
    utilizador: {
      findMany: async (args) => {
        receivedArgs = args;
        return [
          {
            idUtilizador: "u-1",
            firstName: "Maria",
            lastName: "Silva",
            papel: "P01",
            ativo: true,
          },
        ];
      },
    },
  };
  const repo = new PrismaRepository(prisma);
  const rows = await repo.list("Utilizador", { skip: 0, take: 10, where: { ativo: true } });

  assert.deepEqual(receivedArgs.where, { ativo: true });
  assert.equal(receivedArgs.skip, 0);
  assert.equal(receivedArgs.take, 10);
  assert.equal(rows[0].nome, "Maria Silva");
});

test("PrismaRepository.findUserByEmail and findVote query Prisma cleanly", async () => {
  let voteWhere = null;
  const prisma = {
    $queryRaw: async () => [
      {
        idUtilizador: "u-2",
        firstName: "João",
        lastName: "Costa",
        papel: "P04",
        ativo: true,
        email: "joao@giro.test",
      },
    ],
    voto: {
      findUnique: async ({ where }) => {
        voteWhere = where;
        return { idVoto: "v-1", idUtilizador: "u-2", idPedido: "p-1" };
      },
    },
  };
  const repo = new PrismaRepository(prisma);
  const user = await repo.findUserByEmail("joao@giro.test");
  assert.equal(user.nome, "João Costa");
  assert.equal(user.email, "joao@giro.test");

  const vote = await repo.findVote("p-1", "u-2");
  assert.deepEqual(voteWhere, {
    idUtilizador_idPedido: { idUtilizador: "u-2", idPedido: "p-1" },
  });
  assert.equal(vote.idVoto, "v-1");
});
