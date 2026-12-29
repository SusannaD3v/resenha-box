/**
 * Flag central para exibir/ocultar controles de teste local e simulador de bots na UI.
 * Fica ativa apenas em desenvolvimento local (`pnpm dev`) e desativada em produção.
 */
export const ENABLE_LOCAL_TEST_UI = process.env.NODE_ENV === "development";
