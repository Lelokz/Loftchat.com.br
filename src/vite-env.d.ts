/// <reference types="vite/client" />

/** A versão que as pessoas veem (lancamento.json), posta pelo vite.config.ts. */
declare const __VERSAO__: string;
/** O número do patch (lancamento.json), ou null se esta é a versão sem patch. */
declare const __PATCH__: number | null;
/** O número de máquina (desktop/package.json): só para o atualizador e os reportes. */
declare const __MAQUINA__: string;
