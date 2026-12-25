import { deriveAttrs } from './attributes';

// Plantéis das 10 equipas simuladas (T0 = UAE Team Emirates, a equipa do jogador).
// AVISO: nomes e equipas vêm de fontes públicas (Wikipedia, cyclingnews, cyclingarchives, 2026); anos de nascimento e
// especialidades são de conhecimento não verificado; os ATRIBUTOS SÃO ESTIMATIVAS (derivadas da especialidade e do escalão
// 1–4, com ajustes manuais nas estrelas). Os plantéis mudam: podem estar desatualizados. Uso pessoal.
export const TEAMS2026 = [
  { id: 'T0', name: 'UAE Team Emirates' },
  { id: 'T1', name: 'Visma | Lease a Bike' },
  { id: 'T2', name: 'Soudal Quick-Step' },
  { id: 'T3', name: 'Lidl-Trek' },
  { id: 'T4', name: 'INEOS Grenadiers' },
  { id: 'T5', name: 'Alpecin-Premier Tech' },
  { id: 'T6', name: 'Red Bull-BORA-hansgrohe' },
  { id: 'T7', name: 'Decathlon AG2R La Mondiale' },
  { id: 'T8', name: 'Movistar' },
  { id: 'T9', name: 'EF Education-EasyPost' },
];

// Nome|país|ano|especialidade|escalão
const ROWS = [
  [ // UAE
    'Tadej Pogačar|SVN|1998|trep|1', 'João Almeida|POR|1998|trep|2', 'Isaac del Toro|MEX|2003|trep|2', 'Adam Yates|GBR|1992|trep|2',
    'Jay Vine|AUS|1995|trep|3', 'Marc Soler|ESP|1993|trep|3', 'Antonio Morgado|POR|2004|clas|2', 'Jhonatan Narváez|ECU|1997|clas|2',
    'Tim Wellens|BEL|1991|clas|2', 'Benoît Cosnefroy|FRA|1995|clas|3', 'Nils Politt|GER|1994|clas|3', 'Juan Sebastián Molano|COL|1994|sprint|3',
    'Brandon McNulty|USA|1998|rol|3', 'Mikkel Bjerg|DEN|1998|rol|2', 'Felix Großschartner|AUT|1993|rol|3', 'Ivo Oliveira|POR|1996|rol|3',
    'Rui Oliveira|POR|1996|greg|4', 'Johansen|DEN|1999|greg|4', 'Domen Novak|SVN|1995|greg|4', 'Vegard Stake Laengen|NOR|1989|greg|4',
  ],
  [ // Visma
    'Jonas Vingegaard|DEN|1996|trep|1', 'Sepp Kuss|USA|1994|trep|3', 'Matteo Jorgenson|USA|1999|trep|2', 'Davide Piganzoli|ITA|2002|trep|3',
    'Wilco Kelderman|NED|1991|trep|3', 'Wout van Aert|BEL|1994|clas|1', 'Axel Zingle|FRA|1999|clas|3', 'Kielich|BEL|2003|clas|3',
    'Per Strand Hagenes|NOR|2003|clas|2', 'van Belle|NED|2002|clas|3', 'Christophe Laporte|FRA|1992|sprint|2', 'Matthew Brennan|GBR|2005|sprint|3',
    'Edoardo Affini|ITA|1996|rol|3', 'Victor Campenaerts|BEL|1991|rol|3', 'Bruno Armirail|FRA|1993|rol|4', 'Owain Doull|GBR|1993|rol|4',
    'Graat|NED|1999|greg|4', 'Nordhagen|NOR|2001|greg|4', 'Fiorelli|ITA|1995|greg|4', 'Niklas Behrens|GER|2002|greg|4',
  ],
  [ // Soudal
    'Mikel Landa|ESP|1989|trep|3', 'Steff Cras|BEL|1996|trep|3', 'Ilan Van Wilder|BEL|2000|trep|3', 'Valentin Paret-Peintre|FRA|2001|trep|3',
    'Paul Magnier|FRA|2004|sprint|2', 'Tim Merlier|BEL|1992|sprint|2', 'Alberto Dainese|ITA|1998|sprint|3', 'Yves Lampaert|BEL|1991|clas|3',
    'Jasper Stuyven|BEL|1992|clas|3', 'Maximilian Schachmann|GER|1994|clas|3', 'Dylan van Baarle|NED|1992|clas|3', 'Warre Vangheluwe|BEL|2001|clas|3',
    'Ethan Hayter|GBR|1998|rol|3', 'Casper Pedersen|DEN|1996|greg|4', 'Dries Van Gestel|BEL|1994|greg|4', 'Bert Van Lerberghe|BEL|1992|greg|4',
    'Pascal Eenkhoorn|NED|1997|greg|4', 'Bastiaens|BEL|1996|greg|4', 'Gelders|BEL|2002|greg|4', 'Lecerf|BEL|2002|greg|4',
  ],
  [ // Lidl-Trek
    'Mads Pedersen|DEN|1995|clas|1', 'Jonathan Milan|ITA|2000|sprint|1', 'Mattias Skjelmose|DEN|2000|trep|2', 'Juan Ayuso|ESP|2002|trep|2',
    'Giulio Ciccone|ITA|1994|trep|3', 'Tao Geoghegan Hart|GBR|1995|trep|3', 'Lennard Kämna|GER|1996|trep|3', 'Edward Theuns|BEL|1991|sprint|3',
    'Teutenberg|GER|2002|sprint|3', 'Quinn Simmons|USA|2001|clas|3', 'Thibau Nys|BEL|2002|clas|3', 'Jakob Söderqvist|SWE|2003|clas|3',
    'Vacek|CZE|2002|rol|4', 'Matteo Sobrero|ITA|1997|rol|2', 'Søren Kragh Andersen|DEN|1994|rol|3', 'Mathias Norsgaard|DEN|1997|rol|3',
    'Simone Consonni|ITA|1994|greg|4', 'Bauke Mollema|NED|1986|greg|4', 'Toms Skujins|LAT|1991|greg|4', 'Carlos Verona|ESP|1992|greg|4',
  ],
  [ // INEOS
    'Thymen Arensman|NED|1999|trep|2', 'Egan Bernal|COL|1997|trep|2', 'Brandon Rivera|COL|1996|trep|3', 'Carlos Rodríguez|ESP|2001|trep|2',
    'Óscar Rodríguez|ESP|1995|trep|3', 'Michał Kwiatkowski|POL|1990|clas|3', 'Axel Laurance|FRA|2001|clas|3', 'Dorian Godon|FRA|1996|clas|3',
    'Kévin Vauquelin|FRA|2001|clas|3', 'Ben Turner|GBR|1999|clas|3', 'Magnus Sheffield|USA|2002|clas|3', 'Sam Welsford|AUS|1996|sprint|3',
    'Filippo Ganna|ITA|1996|rol|1', 'Tobias Foss|NOR|1997|rol|3', 'Joshua Tarling|GBR|2004|rol|2', 'Bob Jungels|LUX|1992|greg|4',
    'Jack Haig|AUS|1993|greg|4', 'Laurens De Plus|BEL|1995|greg|4', 'Ben Swift|GBR|1987|greg|4', 'Lucas Hamilton|AUS|1996|greg|4',
  ],
  [ // Alpecin
    'Mathieu van der Poel|NED|1995|clas|1', 'Jasper Philipsen|BEL|1998|sprint|1', 'Kaden Groves|AUS|1998|sprint|3', 'Luke Plowright|AUS|2000|sprint|3',
    'Thijssen|BEL|1998|sprint|3', 'Planckaert|BEL|1994|clas|3', 'Florian Sénéchal|FRA|1993|clas|3', 'Riesebeek|NED|1992|clas|3',
    'Debruyne|BEL|2001|clas|3', 'Price-Pejtersen|DEN|1999|rol|2', 'Silvan Dillier|SUI|1990|rol|3', 'Rickaert|BEL|1993|rol|4',
    'Busatto|ITA|2003|trep|3', 'Emiel Verstrynge|BEL|2004|trep|3', 'Vergallito|ITA|1999|trep|4', 'Michael Gogl|AUT|1993|greg|4',
    'Bayer|AUT|1999|greg|4', 'Uhlig|GER|2001|greg|4', 'Belmans|BEL|1990|greg|4', 'Houle|CAN|1990|greg|4',
  ],
  [ // Red Bull-BORA
    'Remco Evenepoel|BEL|2000|trep|1', 'Primož Roglič|SLO|1989|trep|1', 'Florian Lipowitz|GER|2000|trep|2', 'Jai Hindley|AUS|1996|trep|3',
    'Daniel Felipe Martínez|COL|1996|trep|3', 'Danny van Poppel|NED|1993|sprint|3', 'Jordi Meeus|BEL|1998|sprint|3', 'Laurence Pithie|NZL|2002|clas|3',
    'Gianni Moscon|ITA|1994|clas|3', 'Maxim Van Gils|BEL|1999|clas|2', 'Wandahl|DEN|2001|clas|3', 'T. van Dijke|NED|2001|clas|3',
    'Jan Tratnik|SLO|1990|rol|3', 'Nico Denz|GER|1994|rol|3', 'Zwiehoff|GER|1994|greg|4', 'Cattaneo|ITA|1990|greg|4',
    'Aleotti|ITA|1999|greg|4', 'Drizners|AUS|1999|greg|4', 'Fisher-Black|NZL|2001|greg|4', 'Marit|BEL|1999|greg|4',
  ],
  [ // Decathlon
    'Felix Gall|AUT|1998|trep|2', 'Paul Seixas|FRA|2006|trep|2', 'Max Riccitello|USA|2001|trep|3', 'Johannes Staune-Mittet|NOR|2002|trep|3',
    'Aurélien Paret-Peintre|FRA|1996|trep|3', 'Olav Kooij|NED|2001|sprint|2', 'Tobias Lund Andresen|DEN|2002|sprint|2', 'Cees Bol|NED|1995|sprint|3',
    'Tiesj Benoot|BEL|1994|clas|3', 'Oliver Naesen|BEL|1990|clas|3', 'Stan Dewulf|BEL|1997|clas|3', 'Rasmus Søjberg Pedersen|DEN|2002|clas|3',
    'Isidore|FRA|2003|greg|4', 'Stefan Bissegger|SUI|1998|rol|3', 'Callum Scotson|AUS|1996|rol|4', 'Daan Hoole|NED|1999|rol|4',
    'De Pestel|BEL|1998|greg|4', 'Léo Bisiaux|FRA|2004|greg|4', 'Labrosse|FRA|2000|greg|4', 'Chamberlain|AUS|2004|greg|4',
  ],
  [ // Movistar
    'Enric Mas|ESP|1995|trep|2', 'Nairo Quintana|COL|1990|trep|3', 'Juan Pedro López|ESP|1997|trep|3', 'Cian Uijtdebroeks|BEL|2003|trep|3',
    'Einer Rubio|COL|1998|trep|3', 'Jefferson Cepeda|ECU|1996|trep|3', 'Orluis Aular|VEN|1996|sprint|3', 'Jon Barrenetxea|ESP|2000|sprint|3',
    'Iván García Cortina|ESP|1995|clas|3', 'Romo|ESP|1999|clas|3', 'Pablo Sánchez|ESP|2000|clas|4', 'Nelson Oliveira|POR|1989|rol|3',
    'Michel Hessmann|GER|2001|rol|4', 'Lorenzo Milesi|ITA|2002|rol|4', 'Marco Moro|ITA|2002|rol|4', 'Iván Romeo|ESP|2003|rol|4',
    'Gonzalo Serrano|ESP|1994|greg|4', 'Jorge Arcas|ESP|1992|greg|4', 'Albert Torres|ESP|1990|greg|4', 'Canal|ESP|2001|greg|4',
  ],
  [ // EF
    'Richard Carapaz|ECU|1993|trep|2', 'Harry Sweeny|AUS|1998|rol|4', 'Baudin|FRA|2001|trep|3', 'Steinhauser|GER|2001|trep|3',
    'J. A. Cepeda|ECU|1998|trep|3', 'Vincenzo Albanese|ITA|1996|sprint|3', 'Lamperti|USA|2002|sprint|4', 'Simmons|USA|2003|sprint|4',
    'Mikkel Honoré|DEN|1997|rol|3', 'Kasper Asgreen|DEN|1995|clas|2', 'Neilson Powless|USA|1996|clas|3', 'Ben Healy|IRL|2000|clas|3',
    'Michael Valgren|DEN|1992|clas|3', 'Samuele Battistella|ITA|1998|clas|3', 'Rafferty|IRL|2003|rol|4', 'Leonard|CAN|2004|rol|4',
    'Shaw|GBR|1996|greg|4', 'Quinn|USA|2000|greg|4', 'Hobbs|GBR|2004|greg|4', 'van der Lee|NED|2001|greg|4',
  ],
];

// Estrelas com atributos ajustados à mão (montanha, contrarrelogio, sprint, classicas, resistencia, descida). Estimativas.
export const ATTR_OVERRIDES = {
  'Tadej Pogačar': { montanha: 99, contrarrelogio: 93, sprint: 84, classicas: 98, resistencia: 98, descida: 95 },
  'Jonas Vingegaard': { montanha: 98, contrarrelogio: 95, sprint: 62, classicas: 82, resistencia: 96, descida: 93 },
  'Remco Evenepoel': { montanha: 94, contrarrelogio: 99, sprint: 74, classicas: 92, resistencia: 93, descida: 96 },
  'Mathieu van der Poel': { montanha: 80, contrarrelogio: 84, sprint: 88, classicas: 99, resistencia: 94, descida: 94 },
  'Wout van Aert': { montanha: 84, contrarrelogio: 92, sprint: 91, classicas: 97, resistencia: 94, descida: 93 },
  'Primož Roglič': { montanha: 93, contrarrelogio: 93, sprint: 70, classicas: 88, resistencia: 92, descida: 90 },
  'Jasper Philipsen': { montanha: 55, contrarrelogio: 68, sprint: 97, classicas: 85, resistencia: 84, descida: 78 },
  'Jonathan Milan': { montanha: 50, contrarrelogio: 78, sprint: 96, classicas: 76, resistencia: 82, descida: 76 },
  'Filippo Ganna': { montanha: 58, contrarrelogio: 99, sprint: 70, classicas: 82, resistencia: 86, descida: 80 },
  'Mads Pedersen': { montanha: 72, contrarrelogio: 82, sprint: 90, classicas: 94, resistencia: 92, descida: 86 },
  'João Almeida': { montanha: 90, contrarrelogio: 90, sprint: 60, classicas: 80, resistencia: 90, descida: 86 },
  'Isaac del Toro': { montanha: 90, contrarrelogio: 80, sprint: 65, classicas: 82, resistencia: 88, descida: 86 },
  'Adam Yates': { montanha: 90, contrarrelogio: 78, sprint: 62, classicas: 80, resistencia: 88, descida: 86 },
  'Florian Lipowitz': { montanha: 89, contrarrelogio: 86, sprint: 55, classicas: 76, resistencia: 88, descida: 82 },
  'Paul Seixas': { montanha: 88, contrarrelogio: 80, sprint: 62, classicas: 85, resistencia: 86, descida: 84 },
  'Olav Kooij': { montanha: 48, contrarrelogio: 66, sprint: 92, classicas: 70, resistencia: 78, descida: 72 },
  'Tim Merlier': { montanha: 46, contrarrelogio: 64, sprint: 92, classicas: 72, resistencia: 78, descida: 72 },
  'Paul Magnier': { montanha: 50, contrarrelogio: 68, sprint: 90, classicas: 74, resistencia: 78, descida: 72 },
  'Kasper Asgreen': { montanha: 62, contrarrelogio: 86, sprint: 72, classicas: 88, resistencia: 86, descida: 82 },
  'Mattias Skjelmose': { montanha: 88, contrarrelogio: 82, sprint: 66, classicas: 84, resistencia: 86, descida: 82 },
  'Maxim Van Gils': { montanha: 80, contrarrelogio: 74, sprint: 66, classicas: 86, resistencia: 84, descida: 80 },
  'Joshua Tarling': { montanha: 60, contrarrelogio: 94, sprint: 62, classicas: 80, resistencia: 82, descida: 78 },
};

export function buildRiders() {
  const riders = [];
  ROWS.forEach((team, t) => {
    team.forEach((row, n) => {
      const [name, nat, born, type, tier] = row.split('|');
      riders.push({
        id: `T${t}-R${n}`,
        teamId: `T${t}`,
        name,
        nat,
        born: Number(born),
        type,
        attrs: { ...deriveAttrs(type, Number(tier)), ...(ATTR_OVERRIDES[name] ?? {}) },
      });
    });
  });
  return riders;
}
