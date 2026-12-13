export const NAME_REGEX = /^[\p{L}\p{M}]+(?:[\s-][\p{L}\p{M}]+)*$/u;
export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

export const PASSWORD_HINT = "Mínimo 8 caracteres, com maiúscula, minúscula, número e símbolo.";
export const PASSWORD_ERROR =
  "A palavra-passe deve ter pelo menos 8 caracteres, com maiúscula, minúscula, número e símbolo.";
export const NAME_ERROR = "O nome e o apelido só podem conter letras, espaços e hífen.";
