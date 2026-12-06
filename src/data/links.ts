/** Official and fan sources. We link to them and never host the files. */
export const R1 = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st_rules01_en_06jun2023.pdf';
export const R2 = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st_rules02_en_06jun2023.pdf';
export const TB = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st-ex_rules_en_21aug2024.pdf';
export const PP = 'https://www.scorpionmasque.com/Skyteam/documents/ST_Print%26Play_EN.pdf';
export const RTP = 'https://www.scorpionmasque.com/Skyteam/documents/ST_ReadyToPlay_EN.pdf';
export const SITE = 'https://www.scorpionmasque.com/Skyteam/';
export const CS = 'https://guthrieallen.itch.io/clear-skies';
/** Sylvain Couture's solo variant: the file page on BoardGameGeek. */
export const SOLO = 'https://boardgamegeek.com/filepage/268672/solo-variant';
/** This app's repository (CI sets VITE_REPO_URL) and the scenario card format guide. */
export const REPO: string = import.meta.env.VITE_REPO_URL || 'https://github.com/jackyko1991/sky-team-flight-bag';
export const FORMAT = `${REPO}/blob/main/content/scenarios/README.md`;
