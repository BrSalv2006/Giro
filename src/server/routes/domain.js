import { Router } from "express";
import { requireRoles } from "../security/auth.js";

const handle =
  (action, status = 201) =>
  async (req, res, next) => {
    try {
      const result = await action(req);
      if (status === 204) return res.status(204).end();
      return res.status(status).json(result);
    } catch (error) {
      return next(error);
    }
  };

export function domainRoutes({ auth, service }) {
  const router = Router();
  const manager = [auth, requireRoles("P01", "P02", "P03", "P05")];
  const triageManagers = [auth, requireRoles("P01", "P02", "P05")];
  const adminOnly = [auth, requireRoles("P05")];
  const allUsers = [auth, requireRoles("P01", "P02", "P03", "P04", "P05")];

  router.get(
    "/pedidos/semelhantes",
    allUsers,
    handle(
      (req) =>
        service.pesquisarPedidosSemelhantes(typeof req.query.q === "string" ? req.query.q : ""),
      200,
    ),
  );
  router.post(
    "/pedidos",
    allUsers,
    handle((req) => service.createPedido(req.body, req.user.sub)),
  );
  router.patch(
    "/pedidos/:id",
    allUsers,
    handle((req) => service.updatePedido(req.params.id, req.body, req.user), 200),
  );
  router.delete(
    "/pedidos/:id",
    allUsers,
    handle((req) => service.deletePedido(req.params.id, req.user), 204),
  );
  router.post(
    "/pedidos/:pedidoId/votos",
    allUsers,
    handle((req) => service.vote(req.params.pedidoId, req.user.sub)),
  );
  router.post(
    "/pedidos/:pedidoId/comentarios",
    allUsers,
    handle((req) => service.createComment(req.params.pedidoId, req.body, req.user.sub)),
  );
  router.post(
    "/pedidos/:pedidoId/ia-priorizacao",
    triageManagers,
    handle((req) => service.suggestPedidoPrioritization(req.params.pedidoId, req.user.sub), 200),
  );

  router.post(
    "/user-stories",
    manager,
    handle((req) => service.createStory(req.body, req.user.sub)),
  );
  router.patch(
    "/user-stories/:id",
    manager,
    handle((req) => service.updateStory(req.params.id, req.body, req.user), 200),
  );
  router.post(
    "/sprints",
    triageManagers,
    handle((req) => service.createSprint(req.body, req.user)),
  );
  router.patch(
    "/sprints/:id",
    triageManagers,
    handle((req) => service.updateSprint(req.params.id, req.body, req.user), 200),
  );
  router.delete(
    "/sprints/:id",
    triageManagers,
    handle((req) => service.deleteSprint(req.params.id, req.user), 204),
  );
  router.post(
    "/roadmap",
    manager,
    handle((req) => service.createRelease(req.body, req.user.sub)),
  );
  router.post(
    "/dependencias",
    manager,
    handle((req) => service.createDependency(req.body)),
  );
  router.patch(
    "/users/:id",
    adminOnly,
    handle((req) => service.updateUser(req.params.id, req.body, req.user), 200),
  );

  return router;
}
