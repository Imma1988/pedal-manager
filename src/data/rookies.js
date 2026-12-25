import { nextFloat } from '../rng';

// Nomes fictícios para os jovens que entram quando alguém se reforma (não são ciclistas reais).
export const FIRST_NAMES = ['Tiago', 'Mateo', 'Lucas', 'Noah', 'Rafael', 'Enzo', 'Jonas', 'Elias', 'Leon', 'Marco', 'Diogo', 'Hugo', 'Arlo', 'Ivo', 'Nuno', 'Teo'];
export const LAST_NAMES = ['Valente', 'Ferrand', 'Kovač', 'Brandão', 'Moretti', 'Lindqvist', 'Aranda', 'Dufresne', 'Vermeulen', 'Sanchis', 'Halvorsen', 'Pereda', 'Ribeiro', 'Castellan', 'Wouters', 'Olmedo'];
export const NATS = ['POR', 'ESP', 'ITA', 'FRA', 'BEL', 'NED', 'DEN', 'GER', 'GBR', 'SUI'];

const pick = (list, rng) => list[Math.floor(nextFloat(rng) * list.length)];
export const rookieName = (rng) => `${pick(FIRST_NAMES, rng)} ${pick(LAST_NAMES, rng)}`;
export const rookieNat = (rng) => pick(NATS, rng);
