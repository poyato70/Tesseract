/** Origem dos eventos das rotas internas. "Aplicação local" é o nome antigo, aceito em logs exportados. */
export const LOCAL_SOURCE = "Tesseract (local)";
export const isLocalSource = (source: string) => source === LOCAL_SOURCE || source === "Aplicação local";
