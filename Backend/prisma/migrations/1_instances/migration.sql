CREATE TYPE "EstadoPedidoInstancia" AS ENUM ('PENDENTE', 'APROVADO', 'RECUSADO');

CREATE TABLE "instancia" (
    "id_instancia" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "codigo_convite" TEXT NOT NULL,
    "data_criacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instancia_pkey" PRIMARY KEY ("id_instancia")
);

CREATE TABLE "membro_instancia" (
    "id_membro" UUID NOT NULL,
    "id_instancia" UUID NOT NULL,
    "id_utilizador" UUID NOT NULL,
    "papel" "PapelUtilizador" NOT NULL,
    "estado" "EstadoPedidoInstancia" NOT NULL DEFAULT 'PENDENTE',
    "data_entrada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "membro_instancia_pkey" PRIMARY KEY ("id_membro")
);

CREATE UNIQUE INDEX "instancia_codigo_convite_key" ON "instancia"("codigo_convite");
CREATE UNIQUE INDEX "membro_instancia_id_instancia_id_utilizador_key"
    ON "membro_instancia"("id_instancia", "id_utilizador");
CREATE INDEX "membro_instancia_id_utilizador_idx"
    ON "membro_instancia"("id_utilizador");

ALTER TABLE "membro_instancia"
    ADD CONSTRAINT "membro_instancia_id_instancia_fkey"
    FOREIGN KEY ("id_instancia") REFERENCES "instancia"("id_instancia")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "membro_instancia"
    ADD CONSTRAINT "membro_instancia_id_utilizador_fkey"
    FOREIGN KEY ("id_utilizador") REFERENCES "Utilizador"("id_utilizador")
    ON DELETE CASCADE ON UPDATE CASCADE;
