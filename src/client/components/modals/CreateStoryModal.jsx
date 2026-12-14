import { useState, useEffect, useCallback, useMemo } from "react";
import { Layers } from "lucide-react";
import { ModalHeader, ModalTitleInput, ModalTextareaField } from "./ModalFields.jsx";
import { Button } from "../common/Button.jsx";
import { Select } from "../common/Select.jsx";
import { Avatar } from "../common/Avatar.jsx";
import { useAuth, getRoleLabel } from "../../context/AuthContext.jsx";
import { useData } from "../../context/DataContext.jsx";
import { useModal } from "../../context/ModalContext.jsx";

const PRIORITY_OPTIONS = [
  { value: "Baixa", label: "Baixa" },
  { value: "Média", label: "Média" },
  { value: "Alta", label: "Alta" },
  { value: "Urgente", label: "Urgente" },
];

const STORY_POINTS_OPTIONS = [
  { value: "1", label: "1 pt" },
  { value: "2", label: "2 pts" },
  { value: "3", label: "3 pts" },
  { value: "5", label: "5 pts" },
  { value: "8", label: "8 pts" },
  { value: "13", label: "13 pts" },
  { value: "Por estimar", label: "Por estimar" },
];

const DEFAULT_AGILE_DESC =
  "Como [tipo de utilizador], quero [funcionalidade pretendida], para [benefício ou valor de negócio].";

const MAX_TITLE_LENGTH = 120;

/**
 * CreateStoryModal Component
 * Matches Figma frame 342:2074 ("Janela Criar user story", 680x852).
 * Formulates user stories with standard agile template, acceptance criteria,
 * sprint destination, team assignees, priority and estimation.
 */
export function CreateStoryModal() {
  const { isCreateStoryModalOpen, closeCreateStoryModal } = useModal();
  const { currentUser, roleLabel } = useAuth();
  const {
    pedidos = [],
    users = [],
    sprints = [],
    activeSprintLabel = "Sem sprint ativo",
    addStory,
  } = useData();

  const destinationOptions = useMemo(() => {
    const opts = [{ value: "Backlog do produto", label: "Backlog do produto" }];
    const seen = new Set();
    sprints.forEach((sp) => {
      const value = `Sprint ${sp.numeroSprint}`;
      if (!seen.has(value)) {
        seen.add(value);
        const statusText =
          sp.estado === "ATIVO" ? "Em curso" : sp.estado === "PLANEADO" ? "Planeado" : sp.estado;
        opts.push({ value, label: statusText ? `${value} (${statusText})` : value });
      }
    });
    return opts;
  }, [sprints]);

  const defaultTarget =
    sprints.length > 0 && activeSprintLabel !== "Sem sprint ativo"
      ? activeSprintLabel
      : "Backlog do produto";

  const internalMembers = useMemo(() => {
    const filtered = users.filter(
      (u) => u.active !== false && u.role !== "CLIENT" && u.roleCode !== "P04",
    );
    if (
      currentUser?.name &&
      currentUser.role !== "CLIENT" &&
      currentUser.roleCode !== "P04" &&
      !filtered.some((u) => u.name === currentUser.name)
    ) {
      return [...filtered, currentUser];
    }
    return filtered;
  }, [users, currentUser]);

  const assigneeOptions = useMemo(() => {
    return [
      ...internalMembers.map((u) => ({
        value: u.name,
        label: `${u.name} (${getRoleLabel(u.role)})`,
      })),
      { value: "Por atribuir", label: "Por atribuir" },
    ];
  }, [internalMembers]);

  // Estados locais do formulário
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState(DEFAULT_AGILE_DESC);
  const [acceptanceCriteria, setAcceptanceCriteria] = useState("");
  const [target, setTarget] = useState(defaultTarget);
  const [assignee, setAssignee] = useState(currentUser?.name || "Por atribuir");
  const [priority, setPriority] = useState("Média");
  const [points, setPoints] = useState("3");
  const [linkedPedidoId, setLinkedPedidoId] = useState("");
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetForm = useCallback(() => {
    setTitle("");
    setDescription(DEFAULT_AGILE_DESC);
    setAcceptanceCriteria("");
    setTarget(defaultTarget);
    setAssignee(currentUser?.name || "Por atribuir");
    setPriority("Média");
    setPoints("3");
    setLinkedPedidoId("");
    setErrors({});
    setIsSubmitting(false);
  }, [currentUser, defaultTarget]);

  const handleClose = useCallback(() => {
    resetForm();
    closeCreateStoryModal();
  }, [resetForm, closeCreateStoryModal]);

  // Fecha com a tecla ESC
  useEffect(() => {
    if (!isCreateStoryModalOpen) return;

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        handleClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCreateStoryModalOpen, handleClose]);

  if (!isCreateStoryModalOpen) return null;

  // Lista dinâmica de pedidos para vínculo
  const pedidoOptions = [
    { value: "", label: "Nenhum pedido associado" },
    ...pedidos.map((p) => ({
      value: p.id,
      label: `${p.id} · ${p.title.substring(0, 48)}${p.title.length > 48 ? "..." : ""}`,
    })),
  ];

  const handleTitleChange = (e) => {
    const val = e.target.value;
    if (val.length <= MAX_TITLE_LENGTH) {
      setTitle(val);
      if (errors.title) {
        setErrors((prev) => ({ ...prev, title: null }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};
    if (!title.trim()) {
      newErrors.title = "O título da história é obrigatório";
    }
    if (!description.trim() || description.includes("[tipo de utilizador]")) {
      newErrors.description = "Preencha a descrição seguindo a estrutura Como / Quero / Para";
    }
    if (!acceptanceCriteria.trim()) {
      newErrors.acceptanceCriteria = "Defina pelo menos um critério de aceitação";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    const matchedAssignee = internalMembers.find((u) => u.name === assignee);
    const matchedSprint = sprints.find((sp) => `Sprint ${sp.numeroSprint}` === target);
    const resolvedSprint = matchedSprint
      ? `sprint-${matchedSprint.numeroSprint}`
      : target === activeSprintLabel
        ? `sprint-${activeSprintLabel.replace(/\D+/g, "") || "12"}`
        : null;

    // Determina objeto do responsável
    const assigneeObj =
      assignee === "Por atribuir"
        ? null
        : {
            name: assignee,
            initials: assignee
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase(),
            role: matchedAssignee ? getRoleLabel(matchedAssignee.role) : "Membro de Equipa",
          };

    try {
      await addStory({
        title: title.trim(),
        description: description.trim(),
        acceptanceCriteria: acceptanceCriteria
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
        target,
        sprint: resolvedSprint,
        assignee: assigneeObj,
        priority,
        points: points === "Por estimar" ? null : parseInt(points, 10),
        linkedPedidoId: linkedPedidoId || null,
      });
      resetForm();
      closeCreateStoryModal();
    } catch (submitError) {
      setErrors({ submit: submitError.message || "Não foi possível criar a User Story." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDescriptionChange = (e) => {
    setDescription(e.target.value);
    if (errors.description) setErrors((prev) => ({ ...prev, description: null }));
  };

  const handleCriteriaChange = (e) => {
    setAcceptanceCriteria(e.target.value);
    if (errors.acceptanceCriteria) setErrors((prev) => ({ ...prev, acceptanceCriteria: null }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-create-story-title"
    >
      {/* Container Principal da Janela (Figma 680x852 max) */}
      <div
        className="w-full max-w-[680px] bg-bg-surface rounded-2xl border border-border-subtle shadow-xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header do Modal */}
        <ModalHeader
          titleId="modal-create-story-title"
          title="Criar User Story"
          subtitle="Estruture um requisito ágil com critérios de aceitação e esforço estimado."
          Icon={Layers}
          onClose={handleClose}
        />

        {/* 2. Formulário / Corpo */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {errors.submit && (
            <div
              role="alert"
              className="rounded-lg border border-feedback-errorBorder bg-feedback-errorBg px-3 py-2 text-sm text-feedback-errorFg"
            >
              {errors.submit}
            </div>
          )}
          {/* Título da User Story */}
          <div>
            <ModalTitleInput
              id="story-title"
              label="Título da user story"
              value={title}
              maxLength={MAX_TITLE_LENGTH}
              onChange={handleTitleChange}
              placeholder="Ex: Filtrar pedidos por categoria e estado de análise"
              error={errors.title}
            />
          </div>

          {/* Descrição em formato Ágil */}
          <ModalTextareaField
            id="story-desc"
            label="Descrição ágil"
            rows={3}
            value={description}
            onChange={handleDescriptionChange}
            className="p-3 font-sans"
            error={errors.description}
          />

          {/* Critérios de Aceitação */}
          <ModalTextareaField
            id="story-criteria"
            label="Critérios de aceitação"
            rows={3}
            value={acceptanceCriteria}
            onChange={handleCriteriaChange}
            placeholder="Um critério por linha. Ex:&#10;- Permitir selecionar múltiplos estados&#10;- Exibir contagem de itens encontrados"
            className="p-3 font-mono text-xs"
            error={errors.acceptanceCriteria}
          />

          {/* Grid de Destino, Responsável, Prioridade e Esforço */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Destino *"
              options={destinationOptions}
              value={target}
              onChange={(v) => setTarget(v)}
            />

            <Select
              label="Responsável"
              options={assigneeOptions}
              value={assignee}
              onChange={(v) => setAssignee(v)}
            />

            <Select
              label="Prioridade *"
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={(v) => setPriority(v)}
            />

            <Select
              label="Esforço (Story Points)"
              options={STORY_POINTS_OPTIONS}
              value={points}
              onChange={(v) => setPoints(v)}
            />
          </div>

          {/* Pedido de Origem (opcional) */}
          <div>
            <Select
              label="Pedido de origem (opcional)"
              options={pedidoOptions}
              value={linkedPedidoId}
              onChange={(v) => setLinkedPedidoId(v)}
              helperText="Associa esta história a um pedido já submetido pela comunidade"
            />
          </div>
        </form>

        {/* 3. Rodapé com Informação do Criador e Ações */}
        <div className="px-6 py-4 border-t border-border-subtle bg-bg-page flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 select-none">
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-fg-secondary min-w-0">
            <Avatar name={currentUser?.name || "Utilizador"} size={28} />
            <span className="truncate">
              <strong className="text-fg-primary">Autor:</strong>{" "}
              {currentUser?.name || "Utilizador"} ({roleLabel})
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={isSubmitting}>
              Criar user story
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreateStoryModal;
