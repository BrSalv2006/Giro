import { AIAdapter } from '../ai/adapter.js';
import { pedidosService } from './domain/pedidos.service.js';
import { storiesService } from './domain/stories.service.js';
import { sprintsService } from './domain/sprints.service.js';
import { planningService } from './domain/planning.service.js';

export {
  pedidoSchema,
  pedidoUpdateSchema,
  comentarioSchema,
  storySchema,
  storyUpdateSchema,
  sprintSchema,
  sprintUpdateSchema,
  releaseSchema,
  dependencySchema,
  userUpdateSchema,
} from './domain/schemas.js';

export function domainService(repo, aiAdapter = new AIAdapter()) {
  return {
    ...pedidosService(repo, aiAdapter),
    ...storiesService(repo),
    ...sprintsService(repo),
    ...planningService(repo),
  };
}
