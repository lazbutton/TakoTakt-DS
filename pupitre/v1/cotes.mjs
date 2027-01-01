// Le Pupitre V1 : cinq molettes, l'écran, l'ESP32-S3, dans la boîte du Godox X3. Toutes les cotes, en millimètres.
// L'origine est au milieu du couvercle, x vers la droite, y vers l'arrière, vu de dessus.
// La boîte a été mesurée sur ses photos avec une pièce de 2 € (25,75 mm), à 1 mm près : tout part donc du milieu.
export const COUVERCLE = { l: 131, p: 106, h: 62, carton: 2 };
export const BAC = { l: 125.5, p: 101, h: 60, carton: 2 };
export const PIECE = 25.75;

export const FENETRE = { x: 0, y: 14, l: 66, p: 33 };
// Quatre molettes sous l'écran, aussi écartées que la boîte le permet ; la cinquième à sa gauche, à mi-hauteur, dans la même colonne.
export const MOLETTES = [-51.75, -17.25, 17.25, 51.75];
export const RANGEE = -28;
export const TAKO = { x: -51.75, y: 14 };
export const TROU = 7;            // le canon fileté M7 des encodeurs
export const SIGNES = -40;
export const LOGO = { x: -51.75, y: 32.5, l: 9.5 };

// Derrière : le circuit de l'écran, son cadre, sa prise de nappe. Relevé sur ses photos du 29 décembre 2026, à 0,5 mm près : la vitre
// (66,5 × 33,5) est au milieu du circuit, pas du cadre, qui dépasse de 7,5 mm vers la languette orange (l'avant) et de 1,5 de l'autre côté.
export const CIRCUIT = { x: 0, y: 14, l: 82, p: 47.5, trous: [77, 42.5], prise: { l: 26.5, p: 6.6, y: 18.2 } };
export const CADRE = { x: 0, y: 11.5, l: 74.2, p: 43 };
export const ADAPTATEUR = { x: 0, y: 2, l: 28, p: 25, prise: { l: 25, p: 5, y: 9.3 } };
export const PLAQUE = { l: 30, p: 27 };
export const ENCODEUR = { l: 12.5, p: 13.4 };
/** L'ESP32-S3-DevKitC-1, au fond du bac, retourné : ses broches vers le haut, ses deux prises contre la paroi du dos. `usb` : l'axe de
 * celle marquée USB, du côté de J3 (la photo d'Espressif : antenne en haut, vue de face, UART à gauche et USB à droite). Vue de
 * dessus dans la boîte, le dos en haut : J1 à gauche, J3 à droite, donc UART à gauche et USB à droite. */
export const CARTE = { l: 28, p: 70, x: 30, usb: 37, broches: 2.54, rangees: 25.4 };
/** L'ouverture du bac et l'encoche du couvercle, largeur puis hauteur ; l'axe de la prise est à 7,6 mm de la table (relevé sur le modèle 3D). */
export const DOS = { bac: [14, 9], couvercle: [16, 13], axe: 7.6 };

// Les signes sous les quatre molettes : ce que fait leur clic, la molette de gauche tenue enfoncée. Centrés, y vers le bas.
export const SIGNE = [
  { trait: 'M0 -2.3A2.3 2.3 0 1 0 0 2.3A2.3 2.3 0 1 0 0 -2.3', plein: 'M0 -2.3A2.3 2.3 0 0 0 0 2.3Z' },
  { plein: 'M-1.5 -2.2L2.1 0L-1.5 2.2Z' },
  { trait: 'M-1.8 -0.9H0.6A1.4 1.4 0 0 1 0.6 1.9H-1.6M-0.5 -2L-1.8 -0.9L-0.5 0.2' },
  { trait: 'M0 -2.8L0.75 -0.75L2.8 0L0.75 0.75L0 2.8L-0.75 0.75L-2.8 0L-0.75 -0.75Z' },
];
export const NOMS = ['avant, après', 'lecture', 'annuler', 'garder'];

// Les broches de l'ESP32-S3-DevKitC-1 (guide d'Espressif, v1.1), de l'antenne vers les prises. La carte vue de face, antenne en
// haut : J1 à gauche, J3 à droite. G : la masse. 35 à 37 servent à la mémoire de certaines cartes, 38 et 48 à leur voyant.
export const J1 = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G'];
export const J3 = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G'];
/** Qui va où. Chaque molette a ses trois broches côte à côte, dans l'ordre A, B, clic ; l'écran, cinq à la suite. */
export const PINS = [
  { quoi: 'Molette 1', court: '1', rangee: 'J1', broches: [['4', 'A'], ['5', 'B'], ['6', 'clic']] },
  { quoi: 'Molette 2', court: '2', rangee: 'J1', broches: [['7', 'A'], ['15', 'B'], ['16', 'clic']] },
  { quoi: 'Molette 3', court: '3', rangee: 'J1', broches: [['17', 'A'], ['18', 'B'], ['8', 'clic']] },
  { quoi: 'Écran', court: 'écran', rangee: 'J1', broches: [['9', 'D/C'], ['10', '/CS'], ['11', 'SDIN'], ['12', 'SCLK'], ['13', '/RES']] },
  { quoi: 'Molette 4', court: '4', rangee: 'J3', broches: [['1', 'A'], ['2', 'B'], ['42', 'clic']] },
  { quoi: 'Molette Tako', court: 'Tako', rangee: 'J3', broches: [['41', 'A'], ['40', 'B'], ['39', 'clic']] },
];
/** Les trois fils à part : le courant et la masse de l'écran, la masse des cinq molettes. `rang` : leur place sur la rangée, de 0. */
export const COURANT = [
  { quoi: 'Écran, 3V3', rangee: 'J1', rang: 0 }, { quoi: 'Écran, masse', rangee: 'J1', rang: 21 }, { quoi: 'Masse des cinq molettes', rangee: 'J3', rang: 0 },
];
export const NB_FILS = 23;
/** La fiche de l'écran, série quatre fils : où va chacun de ses vingt contacts. */
export const ECRAN_BROCHES = [[1, 'VSS', 'masse'], [2, 'VDD', '3V3'], [3, 'BC_VDD', 'rien'], [4, 'D/C', '9'], [5, 'R/W', 'masse'], [6, 'E', 'masse'], [7, 'SCLK', '12'], [8, 'SDIN', '11'], [9, 'DB2', 'rien'], [10, 'DB3', 'masse'], [11, 'DB4', 'masse'], [12, 'DB5', 'masse'], [13, 'DB6', 'masse'], [14, 'DB7', 'masse'], [15, 'VCC', 'rien'], [16, '/RES', '13'], [17, '/CS', '10'], [18, '/SHDN', 'rien'], [19, 'BS1', 'masse'], [20, 'BS0', 'masse']];
