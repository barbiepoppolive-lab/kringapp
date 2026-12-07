/** Wave 1: the LINE help chat for members stuck at the camera. VITE_LINE_HELP_URL overrides; default = the flagship Kring LINE (@266jjwqh). */
export const lineHelpUrl = (): string => (import.meta.env.VITE_LINE_HELP_URL as string | undefined) || 'https://line.me/R/ti/p/@266jjwqh';
