import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../lib/api.js';
import { getSafeHref } from '../lib/categories.js';
import { supabase } from '../lib/supabase.js';

const POSTER_CACHE_KEY = 'marivamood_poster_cache_v4';
const ITEMS_PER_PAGE = 60;

const FEATURED_STARTERS = [
  {
    source: 'wikidata',
    external_id: 'Q106589659',
    category: 'series',
    title: 'Arcane',
    original_title: 'Arcane',
    year: 2021,
    seasons: 2,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/374/936781.jpg',
    genres: ['Animación', 'Ciencia ficción', 'Acción'],
    synopsis:
      'En medio de la tensión entre la utópica Piltover y la oprimida Zaun, dos hermanas luchan en bandos opuestos de una guerra entre tecnologías mágicas y convicciones.',
    accent: 'linear-gradient(135deg, #2a1b4e 0%, #5b2c82 55%, #1d3557 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q13417189',
    category: 'movie',
    title: 'Interstellar',
    original_title: 'Interstellar',
    year: 2014,
    duration_minutes: 169,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/b/bc/Interstellar_film_poster.jpg',
    genres: ['Ciencia ficción', 'Drama', 'Aventura'],
    synopsis:
      'Un grupo de exploradores viaja a través de un agujero de gusano en el espacio en un intento por asegurar la supervivencia de la humanidad.',
    accent: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 55%, #3b5249 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q1079',
    category: 'series',
    title: 'Breaking Bad',
    original_title: 'Breaking Bad',
    year: 2008,
    seasons: 5,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/501/1253519.jpg',
    genres: ['Drama', 'Suspense', 'Crimen'],
    synopsis:
      'Un profesor de química de instituto diagnosticado con cáncer de pulmón inoperable recurre a fabricar y vender metanfetamina para asegurar el futuro de su familia.',
    accent: 'linear-gradient(135deg, #163020 0%, #2c5e3b 55%, #6b705c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q155653',
    category: 'movie',
    title: 'El viaje de Chihiro',
    original_title: 'Spirited Away',
    year: 2001,
    duration_minutes: 125,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/d/db/Spirited_Away_Japanese_poster.png',
    genres: ['Animación', 'Fantasía', 'Aventura'],
    synopsis:
      'Durante el traslado a su nuevo hogar, una niña de diez años entra en un mundo gobernado por dioses, brujas y espíritus donde los humanos se transforman en bestias.',
    accent: 'linear-gradient(135deg, #3d2645 0%, #832161 55%, #2b4162 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q19798734',
    category: 'series',
    title: 'Stranger Things',
    original_title: 'Stranger Things',
    year: 2016,
    seasons: 4,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/595/1489169.jpg',
    genres: ['Ciencia ficción', 'Terror', 'Misterio'],
    synopsis:
      'Cuando un niño desaparece en un pequeño pueblo en los años 80, sus amigos, su familia y la policía descubren experimentos secretos y fuerzas sobrenaturales.',
    accent: 'linear-gradient(135deg, #3b0d11 0%, #781d26 55%, #1b1f3b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q25188',
    category: 'movie',
    title: 'Origen (Inception)',
    original_title: 'Inception',
    year: 2010,
    duration_minutes: 148,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg',
    genres: ['Ciencia ficción', 'Acción', 'Suspense'],
    synopsis:
      'A un ladrón que roba secretos corporativos a través de la tecnología de compartir sueños se le encomienda la tarea inversa de implantar una idea en la mente de un director.',
    accent: 'linear-gradient(135deg, #1b263b 0%, #415a77 55%, #2b2d42 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q104850608',
    category: 'series',
    title: 'The Last of Us',
    original_title: 'The Last of Us',
    year: 2023,
    seasons: 2,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/563/1409008.jpg',
    genres: ['Drama', 'Ciencia ficción', 'Aventura'],
    synopsis:
      'Veinte años después de que la civilización moderna haya sido destruida, un superviviente endurecido es contratado para sacar a una joven de una zona de cuarentena.',
    accent: 'linear-gradient(135deg, #283618 0%, #4a5d23 55%, #3d342b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q61448040',
    category: 'movie',
    title: 'Parásitos',
    original_title: 'Parasite',
    year: 2019,
    duration_minutes: 132,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/5/53/Parasite_%282019_film%29.png',
    genres: ['Suspense', 'Drama', 'Comedia negra'],
    synopsis:
      'La codicia y la discriminación de clases amenazan la recién formada relación simbiótica entre la adinerada familia Park y el empobrecido clan Kim.',
    accent: 'linear-gradient(135deg, #1f2421 0%, #216869 55%, #49a078 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q28443741',
    category: 'series',
    title: 'Dark',
    original_title: 'Dark',
    year: 2017,
    seasons: 3,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/504/1262352.jpg',
    genres: ['Ciencia ficción', 'Misterio', 'Suspense'],
    synopsis:
      'La desaparición de dos niños en un pueblo alemán saca a la luz la doble vida y las relaciones fracturadas entre cuatro familias a través de distintas generaciones.',
    accent: 'linear-gradient(135deg, #181c24 0%, #2f3e46 55%, #52796f 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q20856803',
    category: 'movie',
    title: 'La La Land',
    original_title: 'La La Land',
    year: 2016,
    duration_minutes: 128,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/a/ab/La_La_Land_%28film%29.png',
    genres: ['Romance', 'Musical', 'Drama'],
    synopsis:
      'Mientras persiguen sus sueños en Los Ángeles, un pianista de jazz y una aspirante a actriz se enamoran mientras intentan reconciliar sus aspiraciones profesionales.',
    accent: 'linear-gradient(135deg, #240046 0%, #5a189a 55%, #3c096c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q76448600',
    category: 'movie',
    title: 'Spider-Man: Cruzando el Multiverso',
    original_title: 'Spider-Man: Across the Spider-Verse',
    year: 2023,
    duration_minutes: 140,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/b/b4/Spider-Man-_Across_the_Spider-Verse_poster.jpg',
    genres: ['Animación', 'Acción', 'Aventura'],
    synopsis:
      'Miles Morales se embarca en una aventura épica a través del multiverso junto a Gwen Stacy y un nuevo equipo de Spider-Personas para proteger su existencia.',
    accent: 'linear-gradient(135deg, #4a0e2e 0%, #9b2242 55%, #1d3557 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q85795211',
    category: 'series',
    title: 'Gambito de dama',
    original_title: "The Queen's Gambit",
    year: 2020,
    seasons: 1,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/277/693622.jpg',
    genres: ['Drama'],
    synopsis:
      'Huérfana y prodigio del ajedrez, Beth Harmon lucha contra las adicciones en su búsqueda por convertirse en la mejor jugadora del mundo en plena Guerra Fría.',
    accent: 'linear-gradient(135deg, #2b2d42 0%, #5c5470 55%, #352f44 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q23572',
    category: 'series',
    title: 'Juego de tronos',
    original_title: 'Game of Thrones',
    year: 2011,
    seasons: 8,
    genres: ['Fantasía', 'Drama', 'Aventura'],
    synopsis:
      'Varias casas nobles luchan por el control del Trono de Hierro de los Siete Reinos mientras una antigua amenaza resurge más allá del Muro.',
    accent: 'linear-gradient(135deg, #1b2028 0%, #3a4759 55%, #23272e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q163872',
    category: 'movie',
    title: 'El caballero oscuro',
    original_title: 'The Dark Knight',
    year: 2008,
    duration_minutes: 152,
    genres: ['Acción', 'Crimen', 'Drama'],
    synopsis:
      'Batman, el teniente Gordon y el fiscal Harvey Dent se enfrentan al Joker, una mente criminal que sumerge Gotham en el caos.',
    accent: 'linear-gradient(135deg, #0d1321 0%, #1d2d44 55%, #3e5c76 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q536250',
    category: 'series',
    title: 'Ataque a los titanes',
    original_title: 'Attack on Titan',
    year: 2013,
    seasons: 4,
    genres: ['Animación', 'Acción', 'Fantasía'],
    synopsis:
      'Tras la destrucción de su ciudad por gigantes devoradores de humanos, Eren Jaeger jura erradicar a los titanes junto al Cuerpo de Exploración.',
    accent: 'linear-gradient(135deg, #3b1c1c 0%, #6b2d2d 55%, #2b2623 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q109116',
    category: 'movie',
    title: 'El señor de los anillos: La comunidad del anillo',
    original_title: 'The Lord of the Rings: The Fellowship of the Ring',
    year: 2001,
    duration_minutes: 178,
    genres: ['Fantasía', 'Aventura'],
    synopsis:
      'Un joven hobbit recibe el Anillo Único y emprende junto a ocho compañeros un peligroso viaje hacia el Monte del Destino para destruirlo.',
    accent: 'linear-gradient(135deg, #1b3022 0%, #3d5a45 55%, #6b5b3e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q117396',
    category: 'series',
    title: 'Death Note',
    original_title: 'Death Note',
    year: 2006,
    seasons: 1,
    genres: ['Animación', 'Suspense', 'Misterio'],
    synopsis:
      'Un estudiante brillante encuentra un cuaderno sobrenatural capaz de matar a cualquier persona cuyo nombre se escriba en él, desatando un duelo mental con el detective L.',
    accent: 'linear-gradient(135deg, #141418 0%, #2f2f3a 55%, #4a1c1c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q25186',
    category: 'movie',
    title: 'Matrix',
    original_title: 'The Matrix',
    year: 1999,
    duration_minutes: 136,
    genres: ['Ciencia ficción', 'Acción'],
    synopsis:
      'Un programador descubre que la realidad que percibe es una simulación creada por máquinas y se une a la rebelión liderada por Morfeo.',
    accent: 'linear-gradient(135deg, #0b2418 0%, #164a32 55%, #0e1a14 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q30184998',
    category: 'series',
    title: 'La casa de papel',
    original_title: 'Money Heist',
    year: 2017,
    seasons: 5,
    genres: ['Crimen', 'Suspense', 'Drama'],
    synopsis:
      'Un enigmático hombre conocido como El Profesor recluta a ocho especialistas para ejecutar el mayor atraco de la historia en la Fábrica Nacional de Moneda y Timbre.',
    accent: 'linear-gradient(135deg, #4a0d14 0%, #8c1c28 55%, #1f1f24 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q25043',
    category: 'movie',
    title: 'El club de la lucha',
    original_title: 'Fight Club',
    year: 1999,
    duration_minutes: 139,
    genres: ['Drama', 'Suspense'],
    synopsis:
      'Un oficinista insomne y un carismático vendedor de jabón fundan un club clandestino de pelea que evoluciona hacia algo mucho mayor.',
    accent: 'linear-gradient(135deg, #2e1526 0%, #5c2849 55%, #1c1b22 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q18391',
    category: 'series',
    title: 'The Office',
    original_title: 'The Office',
    year: 2005,
    seasons: 9,
    genres: ['Comedia'],
    synopsis:
      'Un equipo de documentalistas sigue el día a día de los peculiares empleados de la sucursal de Scranton de la papelera Dunder Mifflin.',
    accent: 'linear-gradient(135deg, #1d2d44 0%, #3d5a80 55%, #293241 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q2831',
    category: 'movie',
    title: 'Pulp Fiction',
    original_title: 'Pulp Fiction',
    year: 1994,
    duration_minutes: 154,
    genres: ['Crimen', 'Drama'],
    synopsis:
      'Las vidas de dos sicarios, un boxeador, la esposa de un gánster y dos atracadores se entrelazan en cuatro historias de violencia y redención en Los Ángeles.',
    accent: 'linear-gradient(135deg, #3d2217 0%, #7a4229 55%, #261812 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q192837',
    category: 'series',
    title: 'Sherlock',
    original_title: 'Sherlock',
    year: 2010,
    seasons: 4,
    genres: ['Misterio', 'Crimen', 'Drama'],
    synopsis:
      'Una adaptación contemporánea en la que Sherlock Holmes y el doctor John Watson resuelven complejos crímenes en el Londres del siglo XXI.',
    accent: 'linear-gradient(135deg, #152238 0%, #2b4570 55%, #1c2536 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q18154821',
    category: 'movie',
    title: 'Your Name',
    original_title: 'Your Name',
    year: 2016,
    duration_minutes: 106,
    genres: ['Animación', 'Romance', 'Fantasía'],
    synopsis:
      'Dos adolescentes que no se conocen descubren que intercambian sus cuerpos de forma intermitente y comienzan a comunicarse dejando notas.',
    accent: 'linear-gradient(135deg, #1d2659 0%, #48468c 55%, #7a3e65 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q181677',
    category: 'series',
    title: 'Peaky Blinders',
    original_title: 'Peaky Blinders',
    year: 2013,
    seasons: 6,
    genres: ['Crimen', 'Drama'],
    synopsis:
      'En el Birmingham de posguerra, la ambiciosa banda liderada por Tommy Shelby expande su imperio criminal frente a rivales y autoridades.',
    accent: 'linear-gradient(135deg, #1f2226 0%, #3c434a 55%, #292522 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q603728',
    category: 'movie',
    title: 'El lobo de Wall Street',
    original_title: 'The Wolf of Wall Street',
    year: 2013,
    duration_minutes: 180,
    genres: ['Biografía', 'Comedia', 'Crimen'],
    synopsis:
      'Basada en la historia real de Jordan Belfort, desde su fulgurante ascenso como corredor de bolsa en Nueva York hasta su caída por fraude.',
    accent: 'linear-gradient(135deg, #1c2b3a 0%, #385878 55%, #1c232b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q1145764',
    category: 'series',
    title: 'Rick y Morty',
    original_title: 'Rick and Morty',
    year: 2013,
    seasons: 7,
    genres: ['Animación', 'Ciencia ficción', 'Comedia'],
    synopsis:
      'Un científico genio y excéntrico arrastra a su nieto Morty a peligrosas aventuras interdimensionales por todo el multiverso.',
    accent: 'linear-gradient(135deg, #123638 0%, #246a6e 55%, #2c4a2e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q192724',
    category: 'movie',
    title: 'Gladiator',
    original_title: 'Gladiator',
    year: 2000,
    duration_minutes: 155,
    genres: ['Acción', 'Drama', 'Aventura'],
    synopsis:
      'Traicionado por el corrupto hijo del emperador, un general romano es reducido a la esclavitud y lucha como gladiador en el Coliseo para vengar a su familia.',
    accent: 'linear-gradient(135deg, #3b2d1f 0%, #73573b 55%, #2b231c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q56479087',
    category: 'series',
    title: 'The Boys',
    original_title: 'The Boys',
    year: 2019,
    seasons: 4,
    genres: ['Acción', 'Ciencia ficción', 'Comedia negra'],
    synopsis:
      'Un grupo de vigilantes se propone desenmascarar y frenar a los superhéroes corruptos que abusan de sus poderes bajo el amparo de una megacorporación.',
    accent: 'linear-gradient(135deg, #1c2236 0%, #38446b 55%, #5c1d24 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q134773',
    category: 'movie',
    title: 'Forrest Gump',
    original_title: 'Forrest Gump',
    year: 1994,
    duration_minutes: 142,
    genres: ['Drama', 'Romance'],
    synopsis:
      'A través de varias décadas, un hombre bondadoso de Alabama presencia y participa sin proponérselo en algunos de los momentos clave del siglo XX.',
    accent: 'linear-gradient(135deg, #1f3340 0%, #3e6680 55%, #4a5d4e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q54860489',
    category: 'series',
    title: 'Euphoria',
    original_title: 'Euphoria',
    year: 2019,
    seasons: 2,
    genres: ['Drama'],
    synopsis:
      'Un grupo de estudiantes de secundaria navega entre el amor, la amistad, las adicciones y la identidad en la era de las redes sociales.',
    accent: 'linear-gradient(135deg, #2d1447 0%, #61268c 55%, #1d2a59 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q172241',
    category: 'movie',
    title: 'El padrino',
    original_title: 'The Godfather',
    year: 1972,
    duration_minutes: 175,
    genres: ['Crimen', 'Drama'],
    synopsis:
      'El envejecido patriarca de una dinastía criminal de Nueva York transfiere el control de su imperio clandestino a su reacio hijo menor.',
    accent: 'linear-gradient(135deg, #261b17 0%, #4d362e 55%, #1c1715 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q18215129',
    category: 'series',
    title: 'Better Call Saul',
    original_title: 'Better Call Saul',
    year: 2015,
    seasons: 6,
    genres: ['Crimen', 'Drama'],
    synopsis:
      'La transformación gradual del abogado Jimmy McGill en el astuto y moralmente flexible Saul Goodman antes de conocer a Walter White.',
    accent: 'linear-gradient(135deg, #3b2618 0%, #754b2f 55%, #2b241f 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q103474',
    category: 'movie',
    title: 'El silencio de los corderos',
    original_title: 'The Silence of the Lambs',
    year: 1991,
    duration_minutes: 118,
    genres: ['Suspense', 'Terror', 'Crimen'],
    synopsis:
      'Una joven cadete del FBI recurre a la ayuda del brillante y manipulador psiquiatra caníbal Hannibal Lecter para atrapar a otro asesino en serie.',
    accent: 'linear-gradient(135deg, #1a2421 0%, #344741 55%, #211d1d 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q21935724',
    category: 'series',
    title: 'Black Mirror',
    original_title: 'Black Mirror',
    year: 2011,
    seasons: 6,
    genres: ['Ciencia ficción', 'Suspense', 'Drama'],
    synopsis:
      'Antología de relatos independientes que exploran el lado oscuro e inquietante de la tecnología moderna y su impacto en la sociedad.',
    accent: 'linear-gradient(135deg, #12171f 0%, #263142 55%, #1a2930 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q2875',
    category: 'movie',
    title: 'Titanic',
    original_title: 'Titanic',
    year: 1997,
    duration_minutes: 194,
    genres: ['Romance', 'Drama'],
    synopsis:
      'Una joven aristócrata y un artista sin recursos se enamoran a bordo del lujoso transatlántico RMS Titanic durante su viaje inaugural.',
    accent: 'linear-gradient(135deg, #12263a 0%, #244c73 55%, #192d3b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q108672902',
    category: 'series',
    title: 'Miércoles',
    original_title: 'Wednesday',
    year: 2022,
    seasons: 1,
    genres: ['Comedia', 'Fantasía', 'Misterio'],
    synopsis:
      'Mientras estudia en la Academia Nunca Más, Miércoles Addams intenta dominar su habilidad psíquica e investigar una serie de asesinatos locales.',
    accent: 'linear-gradient(135deg, #1d1829 0%, #3a3052 55%, #17161c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q83495',
    category: 'movie',
    title: 'Avatar',
    original_title: 'Avatar',
    year: 2009,
    duration_minutes: 162,
    genres: ['Ciencia ficción', 'Aventura', 'Acción'],
    synopsis:
      'Un exmarine parapléjico enviado a la luna Pandora se debate entre cumplir sus órdenes o proteger el mundo alienígena que siente como su hogar.',
    accent: 'linear-gradient(135deg, #0f2c3d 0%, #1e587a 55%, #1d4a46 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q79784',
    category: 'series',
    title: 'Friends',
    original_title: 'Friends',
    year: 1994,
    seasons: 10,
    genres: ['Comedia', 'Romance'],
    synopsis:
      'Seis amigos veinteañeros comparten risas, desamores y peripecias profesionales mientras viven en Manhattan.',
    accent: 'linear-gradient(135deg, #2b1e3d 0%, #563c7a 55%, #3b2d4a 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q184843',
    category: 'movie',
    title: 'El castillo ambulante',
    original_title: "Howl's Moving Castle",
    year: 2004,
    duration_minutes: 119,
    genres: ['Animación', 'Fantasía', 'Aventura'],
    synopsis:
      'Transformada en anciana por la maldición de una bruja, una joven sombrerera busca refugio en el castillo mágico del misterioso mago Howl.',
    accent: 'linear-gradient(135deg, #233342 0%, #466685 55%, #5c4b3b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q48774746',
    category: 'series',
    title: 'Guardianes de la noche (Demon Slayer)',
    original_title: 'Demon Slayer: Kimetsu no Yaiba',
    year: 2019,
    seasons: 4,
    genres: ['Animación', 'Acción', 'Fantasía'],
    synopsis:
      'Tras el ataque de un demonio a su familia, Tanjiro Kamado se convierte en cazador de demonios para devolver la humanidad a su hermana Nezuko.',
    accent: 'linear-gradient(135deg, #16332b 0%, #2c6656 55%, #4a2328 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q154958',
    category: 'movie',
    title: 'El show de Truman',
    original_title: 'The Truman Show',
    year: 1998,
    duration_minutes: 103,
    genres: ['Comedia', 'Drama', 'Ciencia ficción'],
    synopsis:
      'Un hombre descubre poco a poco que toda su vida ha sido un gigantesco programa de telerrealidad transmitido en directo las 24 horas.',
    accent: 'linear-gradient(135deg, #1b364a 0%, #366c94 55%, #2b4a5e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q89281794',
    category: 'series',
    title: 'Jujutsu Kaisen',
    original_title: 'Jujutsu Kaisen',
    year: 2020,
    seasons: 2,
    genres: ['Animación', 'Acción', 'Fantasía'],
    synopsis:
      'Yuji Itadori ingiere un talismán maldito para salvar a sus amigos y entra en una escuela de hechicería para combatir maldiciones.',
    accent: 'linear-gradient(135deg, #181d36 0%, #303a6b 55%, #4a1c2e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q103360',
    category: 'movie',
    title: 'Cadena perpetua',
    original_title: 'The Shawshank Redemption',
    year: 1994,
    duration_minutes: 142,
    genres: ['Drama'],
    synopsis:
      'Condenado injustamente a cadena perpetua, un banquero forja una profunda amistad en prisión mientras mantiene viva la esperanza de libertad.',
    accent: 'linear-gradient(135deg, #1d262e 0%, #3a4c5c 55%, #293036 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q4354534',
    category: 'series',
    title: 'Chernobyl',
    original_title: 'Chernobyl',
    year: 2019,
    seasons: 1,
    genres: ['Drama', 'Historia'],
    synopsis:
      'Crónica de los sacrificios y las decisiones políticas y científicas tras el desastre nuclear ocurrido en abril de 1986 en la Unión Soviética.',
    accent: 'linear-gradient(135deg, #1e2421 0%, #3c4742 55%, #4a4735 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q191532',
    category: 'movie',
    title: 'Shutter Island',
    original_title: 'Shutter Island',
    year: 2010,
    duration_minutes: 138,
    genres: ['Suspense', 'Misterio', 'Drama'],
    synopsis:
      'En 1954, dos agentes federales viajan a un hospital psiquiátrico aislado en una isla para investigar la inexplicable desaparición de una paciente.',
    accent: 'linear-gradient(135deg, #142229 0%, #284452 55%, #1c282e 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q60531591',
    category: 'series',
    title: 'El juego del calamar',
    original_title: 'Squid Game',
    year: 2021,
    seasons: 2,
    genres: ['Suspense', 'Drama', 'Acción'],
    synopsis:
      'Cientos de personas con graves problemas económicos aceptan competir en juegos infantiles con consecuencias mortales por un premio multimillonario.',
    accent: 'linear-gradient(135deg, #14332d 0%, #28665a 55%, #6b1d3a 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q221109',
    category: 'movie',
    title: 'Whiplash',
    original_title: 'Whiplash',
    year: 2014,
    duration_minutes: 106,
    genres: ['Drama', 'Música'],
    synopsis:
      'Un joven y ambicioso baterista de jazz se somete a los métodos extremos y implacables de un exigente director de conservatorio.',
    accent: 'linear-gradient(135deg, #2b1f14 0%, #573e28 55%, #1f1a17 100%)',
  },
];

const FALLBACK_GRADIENTS = [
  'linear-gradient(145deg, #162e26 0%, #264d3e 52%, #13221c 100%)',
  'linear-gradient(145deg, #1c233b 0%, #34426b 52%, #151a2c 100%)',
  'linear-gradient(145deg, #321a36 0%, #5c2d63 52%, #221226 100%)',
  'linear-gradient(145deg, #182c48 0%, #2f5578 52%, #122035 100%)',
  'linear-gradient(145deg, #362427 0%, #613d43 52%, #241719 100%)',
];

function getCardGradient(title, idx = 0) {
  const code = String(title || '').charCodeAt(0) || idx;
  return FALLBACK_GRADIENTS[(code + idx) % FALLBACK_GRADIENTS.length];
}

function getPosterMonogram(title) {
  const words = String(title || '')
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'MM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

function normalizeTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getVisiblePageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...');
    }
    result.push(sorted[i]);
  }
  return result;
}

function readPosterCache() {
  try {
    const raw = localStorage.getItem(POSTER_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writePosterCache(cache) {
  try {
    localStorage.setItem(POSTER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignoramos si el almacenamiento está lleno
  }
}

export default function CatalogView({
  activeRoom,
  roomItems = [],
  pendingCount = 0,
  isAdmin = false,
  refreshNonce = 0,
  onItemAdded,
  onOpenDecider,
  onNavigate,
  onMoodChange,
}) {
  const catalogTopRef = useRef(null);
  const [catalogItems, setCatalogItems] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [posterMap, setPosterMap] = useState(() => readPosterCache());
  const [brokenPosters, setBrokenPosters] = useState(() => new Set());
  const attemptedPosterKeys = useRef(new Set());

  const [filterType, setFilterType] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState([]);
  const [searchInfo, setSearchInfo] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);

  const [posterEditorItem, setPosterEditorItem] = useState(null);
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [savingPoster, setSavingPoster] = useState(false);
  const [posterError, setPosterError] = useState('');

  const loadGlobalCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await apiFetch('/api/search?browse=1');
      if (Array.isArray(data?.items)) {
        setCatalogItems(data.items);
      }
    } catch {
      // Si falla la red, mostramos igualmente el catálogo base
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadGlobalCatalog();
  }, [loadGlobalCatalog, refreshNonce]);

  const roomItemByCatalogId = useMemo(() => {
    const map = new Map();
    for (const item of roomItems) {
      if (item.catalog_id) map.set(item.catalog_id, item);
      map.set(`title:${normalizeTitleKey(item.title)}`, item);
    }
    return map;
  }, [roomItems]);

  const combinedCatalog = useMemo(() => {
    const seenExternal = new Set();
    const seenTitles = new Set();
    const merged = [];

    for (const item of catalogItems) {
      if (item.external_id) seenExternal.add(`${item.source}:${item.external_id}`);
      seenTitles.add(normalizeTitleKey(item.title));
      merged.push({ ...item, isSavedInCatalog: true });
    }

    for (const starter of FEATURED_STARTERS) {
      const extKey = `${starter.source}:${starter.external_id}`;
      const titleKey = normalizeTitleKey(starter.title);
      if (seenExternal.has(extKey) || seenTitles.has(titleKey)) continue;
      merged.push({ ...starter, isSavedInCatalog: false });
    }

    return merged;
  }, [catalogItems]);

  const availableGenres = useMemo(() => {
    const genreMap = new Map();
    for (const item of combinedCatalog) {
      if (!Array.isArray(item.genres)) continue;
      for (const rawGenre of item.genres) {
        const clean = String(rawGenre || '').trim();
        if (!clean) continue;
        const norm = normalizeTitleKey(clean);
        if (!genreMap.has(norm)) {
          const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
          genreMap.set(norm, formatted);
        }
      }
    }
    return Array.from(genreMap.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [combinedCatalog]);

  const visibleCatalog = useMemo(() => {
    const q = normalizeTitleKey(searchQuery);
    return combinedCatalog.filter((item) => {
      if (filterType === 'movie' && item.category !== 'movie') return false;
      if (filterType === 'series' && item.category !== 'series') return false;

      const inRoom =
        (item.id && roomItemByCatalogId.has(item.id)) ||
        roomItemByCatalogId.has(`title:${normalizeTitleKey(item.title)}`);
      if (filterType === 'in_room' && !inRoom) return false;

      if (selectedGenre) {
        const hasGenre = Array.isArray(item.genres)
          ? item.genres.some((g) => normalizeTitleKey(g) === selectedGenre)
          : false;
        if (!hasGenre) return false;
      }

      if (!q) return true;
      const inTitle = normalizeTitleKey(item.title).includes(q);
      const inOrig = normalizeTitleKey(item.original_title || '').includes(q);
      const inGenres = Array.isArray(item.genres)
        ? item.genres.some((g) => normalizeTitleKey(g).includes(q))
        : false;
      return inTitle || inOrig || inGenres;
    });
  }, [combinedCatalog, filterType, selectedGenre, searchQuery, roomItemByCatalogId]);

  const totalPages = Math.max(1, Math.ceil(visibleCatalog.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedCatalog = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return visibleCatalog.slice(start, start + ITEMS_PER_PAGE);
  }, [visibleCatalog, safePage]);

  useEffect(() => {
    if (loadingCatalog) return undefined;

    const missing = paginatedCatalog.filter((item) => {
      const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
      if (getSafeHref(item.cover_url)) return false;
      if (posterMap[pKey]) return false;
      if (attemptedPosterKeys.current.has(pKey)) return false;
      return true;
    });

    if (missing.length === 0) return undefined;

    let cancelled = false;

    async function hydrateMissingPosters() {
      for (const item of missing.slice(0, 12)) {
        if (cancelled) break;
        const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
        attemptedPosterKeys.current.add(pKey);

        try {
          const params = new URLSearchParams({
            poster: '1',
            title: item.title,
            category: item.category === 'series' ? 'series' : 'movie',
          });
          if (item.original_title) params.set('original_title', item.original_title);
          if (item.id) params.set('id', item.id);

          const res = await apiFetch(`/api/search?${params.toString()}`);
          if (!cancelled && res?.cover_url) {
            setPosterMap((prev) => {
              const next = { ...prev, [pKey]: res.cover_url };
              writePosterCache(next);
              return next;
            });
          }
        } catch {
          // Si falla una carátula, conserva su diseño minimalista
        }
      }
    }

    hydrateMissingPosters();
    return () => {
      cancelled = true;
    };
  }, [paginatedCatalog, loadingCatalog, posterMap]);

  function goToPage(nextPage) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    if (catalogTopRef.current) {
      catalogTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function getResolvedCover(item) {
    const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
    if (brokenPosters.has(pKey)) return null;
    return getSafeHref(item.cover_url) || getSafeHref(posterMap[pKey]) || null;
  }

  function openPosterEditor(item) {
    setPosterEditorItem(item);
    setPosterUrlInput(getResolvedCover(item) || '');
    setPosterError('');
  }

  async function persistAdminCover(targetItem, nextUrl) {
    setSavingPoster(true);
    setPosterError('');

    try {
      const res = await apiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'set_cover',
          catalog_id: targetItem.id || null,
          source: targetItem.source || 'wikidata',
          external_id: targetItem.external_id || null,
          category: targetItem.category === 'series' ? 'series' : 'movie',
          title: targetItem.title,
          original_title: targetItem.original_title || null,
          year: targetItem.year ?? null,
          duration_minutes: targetItem.duration_minutes ?? null,
          seasons: targetItem.seasons ?? null,
          synopsis: targetItem.synopsis || null,
          genres: Array.isArray(targetItem.genres) ? targetItem.genres : [],
          cover_url: nextUrl || '',
        },
      });

      const saved = res?.item;
      if (saved) {
        setCatalogItems((prev) => [
          saved,
          ...prev.filter(
            (entry) =>
              entry.id !== saved.id &&
              normalizeTitleKey(entry.title) !== normalizeTitleKey(saved.title)
          ),
        ]);
      }

      const pKey = `${targetItem.category || 'movie'}:${normalizeTitleKey(targetItem.title)}`;
      setBrokenPosters((prev) => {
        const next = new Set(prev);
        next.delete(pKey);
        return next;
      });
      setPosterMap((prev) => {
        const next = { ...prev };
        if (nextUrl) next[pKey] = nextUrl;
        else delete next[pKey];
        writePosterCache(next);
        return next;
      });

      setPosterEditorItem(null);
      setFeedback({
        type: 'ok',
        text: nextUrl
          ? `Portada de «${targetItem.title}» actualizada para todo el catálogo.`
          : `Portada personalizada de «${targetItem.title}» eliminada.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      setPosterError(err?.message || 'No se pudo guardar la portada.');
    } finally {
      setSavingPoster(false);
    }
  }

  async function handleAdminPosterFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !posterEditorItem || !supabase) return;

    if (!file.type.startsWith('image/')) {
      setPosterError('Selecciona una imagen válida (JPG, PNG o WebP).');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setPosterError('La imagen no puede superar 4 MB.');
      return;
    }

    setSavingPoster(true);
    setPosterError('');

    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (!uid) throw new Error('Sesión no válida para subir imágenes.');

      const ext =
        (file.name.split('.').pop() || 'jpg')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'jpg';
      const slug =
        normalizeTitleKey(posterEditorItem.title)
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 32) || 'poster';
      const filePath = `${uid}/catalog-posters/${slug}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = pub?.publicUrl;
      if (!publicUrl) throw new Error('No se pudo obtener el enlace público de la imagen.');

      await persistAdminCover(posterEditorItem, publicUrl);
    } catch (err) {
      setPosterError(err?.message || 'No se pudo subir la imagen al almacenamiento.');
      setSavingPoster(false);
    }
  }

  const runRemoteSearch = useCallback(
    async (rawQuery, nextType = filterType) => {
      const clean = String(rawQuery || '').trim();
      if (clean.length < 2) {
        setRemoteSearchResults([]);
        setSearchInfo('');
        return;
      }

      setSearchingRemote(true);
      setSearchInfo('');
      setFeedback(null);

      try {
        const params = new URLSearchParams({ q: clean, remote: '1' });
        if (nextType === 'movie' || nextType === 'series') {
          params.set('category', nextType);
        }

        const data = await apiFetch(`/api/search?${params.toString()}`);
        const local = Array.isArray(data?.local) ? data.local : [];
        const remote = Array.isArray(data?.remote) ? data.remote : [];

        if (local.length > 0) {
          setCatalogItems((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const fresh = local.filter((l) => l.id && !existingIds.has(l.id));
            return fresh.length > 0 ? [...fresh, ...prev] : prev;
          });
        }

        setRemoteSearchResults(remote);
        if (remote.length === 0 && local.length === 0) {
          setSearchInfo(
            nextType === 'movie'
              ? 'No encontramos películas con ese nombre. Prueba en inglés o cambia a «Todas».'
              : nextType === 'series'
                ? 'No encontramos series con ese nombre. Prueba en inglés o cambia a «Todas».'
                : 'No encontramos coincidencias exactas. Prueba con otro título o en inglés.'
          );
        } else if (remote.length > 0) {
          setSearchInfo(
            'Pulsa «+ Peli al catálogo» o «+ Serie al catálogo» para guardarla con su portada.'
          );
        }
        if (onMoodChange) onMoodChange(remote.length + local.length > 0 ? 'excited' : 'calm');
      } catch (error) {
        setSearchInfo(error?.message || 'No se pudo completar la búsqueda externa.');
      } finally {
        setSearchingRemote(false);
      }
    },
    [filterType, onMoodChange]
  );

  function handleSearchSubmit(event) {
    event.preventDefault();
    runRemoteSearch(searchQuery, filterType);
  }

  function handleFilterTypeChange(nextType) {
    setFilterType(nextType);
    setCurrentPage(1);
    if (searchQuery.trim().length >= 2 && (nextType === 'movie' || nextType === 'series' || nextType === 'all')) {
      runRemoteSearch(searchQuery, nextType);
    }
  }

  async function handleAddCatalogOrRoom(item, preferredCategory = null) {
    const key = item.id
      ? `cat:${item.id}`
      : `${item.source || 'wikidata'}:${item.external_id || item.title}`;

    setBusyKey(key);
    setFeedback(null);

    try {
      if (item.id && item.isSavedInCatalog) {
        if (!activeRoom) {
          setFeedback({
            type: 'info',
            text: `«${item.title}» ya está en el catálogo. Crea o elige una sala en «Salas y Listas» para guardarla en tu lista.`,
          });
          return;
        }

        const res = await apiFetch('/api/items', {
          method: 'POST',
          body: {
            room_id: activeRoom.id,
            category: item.category === 'series' ? 'series' : 'movie',
            title: item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            share_to_catalog: false,
          },
        });

        if (res?.item && onItemAdded) onItemAdded(res.item);
        setFeedback({
          type: 'ok',
          text: `«${item.title}» añadida a tu sala «${activeRoom.name}».`,
        });
        if (onMoodChange) onMoodChange('excited');
        return;
      }

      let resolvedCatalog = null;
      let resolvedRoomItem = null;

      if (
        item.external_id &&
        (item.source === 'wikidata' ||
          item.source === 'wikipedia' ||
          item.source === 'tvmaze' ||
          item.source === 'itunes')
      ) {
        const res = await apiFetch('/api/resolve', {
          method: 'POST',
          body: {
            source: item.source,
            external_id: item.external_id,
            category: preferredCategory || item.category || undefined,
            title: item.title,
            original_title: item.original_title || item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            genres: Array.isArray(item.genres) ? item.genres : [],
            cover_url: item.cover_url || null,
            wiki_url: item.wiki_url || null,
            room_id: activeRoom?.id || null,
            add_to_room: Boolean(activeRoom),
          },
        });
        resolvedCatalog = res?.item || null;
        resolvedRoomItem = res?.room_item || null;
      } else if (activeRoom) {
        const res = await apiFetch('/api/items', {
          method: 'POST',
          body: {
            room_id: activeRoom.id,
            category: preferredCategory || item.category || 'movie',
            title: item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            share_to_catalog: true,
          },
        });
        resolvedCatalog = res?.catalog_item || null;
        resolvedRoomItem = res?.item || null;
      }

      if (!resolvedCatalog) {
        throw new Error('No se pudo guardar este título en el catálogo global.');
      }

      setCatalogItems((prev) => [
        resolvedCatalog,
        ...prev.filter((entry) => entry.id !== resolvedCatalog.id),
      ]);
      setCurrentPage(1);

      setRemoteSearchResults((prev) =>
        prev.filter((entry) => entry.external_id !== item.external_id)
      );

      if (resolvedRoomItem && onItemAdded) {
        onItemAdded(resolvedRoomItem);
      }

      setFeedback({
        type: 'ok',
        text: activeRoom
          ? `«${resolvedCatalog.title || item.title}» sumada al catálogo general y a «${activeRoom.name}».`
          : `«${resolvedCatalog.title || item.title}» sumada al catálogo general.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo añadir este título.',
      });
    } finally {
      setBusyKey('');
    }
  }

  return (
    <section ref={catalogTopRef} className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Catálogo de Películas y Series</h2>
          <p className="panel-subtitle">
            Toca cualquier título para abrir su ficha, guardarlo en tu sala o buscar uno nuevo.
          </p>
        </div>

        <div className="hero-actions">
          {activeRoom ? (
            <>
              <button type="button" className="btn-primary" onClick={onOpenDecider}>
                ¿Qué vemos hoy? ({pendingCount})
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('rooms')}
              >
                Sala: {activeRoom.name}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onNavigate('rooms')}
            >
              Crear o unirse a una sala
            </button>
          )}
        </div>
      </div>

      <form className="auth-form" onSubmit={handleSearchSubmit}>
        <div className="search-bar">
          <input
            type="text"
            className="field-input"
            placeholder="Buscar película o serie en el catálogo o añadir una nueva…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
              if (!e.target.value.trim()) {
                setRemoteSearchResults([]);
                setSearchInfo('');
              }
            }}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={searchingRemote || searchQuery.trim().length < 2}
          >
            {searchingRemote ? 'Buscando…' : 'Buscar y añadir'}
          </button>
        </div>

        <div className="filter-pills catalog-filter-bar">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'movie', label: 'Películas' },
            { id: 'series', label: 'Series' },
            { id: 'in_room', label: 'En mi sala' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip chip-btn ${filterType === tab.id ? 'is-active' : ''}`}
              onClick={() => handleFilterTypeChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}

          <select
            className="chip chip-btn catalog-genre-select"
            aria-label="Filtrar por género"
            value={selectedGenre}
            onChange={(e) => {
              setSelectedGenre(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">Género: Todos</option>
            {availableGenres.map((genre) => (
              <option key={genre.value} value={genre.value}>
                {genre.label}
              </option>
            ))}
          </select>
        </div>
      </form>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {(remoteSearchResults.length > 0 || searchInfo) && (
        <div className="catalog-remote-box">
          <div className="category-group-label">¿NO ESTABA? SÚMALO AL CATÁLOGO</div>
          {searchInfo && <p className="panel-subtitle">{searchInfo}</p>}
          {remoteSearchResults.length > 0 && (
            <div className="search-results">
              {remoteSearchResults.slice(0, 8).map((rem) => {
                const key = `${rem.source}:${rem.external_id}`;
                const showMovieBtn =
                  filterType !== 'series' && rem.category !== 'series';
                const showSeriesBtn =
                  filterType !== 'movie' && rem.category !== 'movie';

                return (
                  <div key={key} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{rem.title}</div>
                        {rem.description && (
                          <div className="search-result-meta">{rem.description}</div>
                        )}
                      </div>
                      <div className="hero-actions">
                        {showMovieBtn && (
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={busyKey === key}
                            onClick={() => handleAddCatalogOrRoom(rem, 'movie')}
                          >
                            {busyKey === key ? 'Guardando…' : '+ Peli al catálogo'}
                          </button>
                        )}
                        {showSeriesBtn && (
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={busyKey === key}
                            onClick={() => handleAddCatalogOrRoom(rem, 'series')}
                          >
                            {busyKey === key ? 'Guardando…' : '+ Serie al catálogo'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loadingCatalog && catalogItems.length === 0 ? (
        <p className="panel-subtitle">Cargando catálogo de películas y series…</p>
      ) : paginatedCatalog.length === 0 ? (
        <div className="custom-list-box">
          <div className="search-result-title">No hay títulos con estos filtros</div>
          <p className="panel-subtitle">
            Prueba a cambiar el género o pulsa <strong>Buscar y añadir</strong> arriba para traer
            esa película o serie al catálogo.
          </p>
        </div>
      ) : (
        <>
          <div className="catalog-grid">
            {paginatedCatalog.map((item, idx) => {
              const roomEntry =
                (item.id && roomItemByCatalogId.get(item.id)) ||
                roomItemByCatalogId.get(`title:${normalizeTitleKey(item.title)}`) ||
                null;

              const key = item.id
                ? `cat:${item.id}`
                : `${item.source || 'wikidata'}:${item.external_id || item.title}`;

              const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
              const safeCover = getResolvedCover(item);
              const metaLine = [
                item.year,
                item.category === 'series'
                  ? item.seasons
                    ? `${item.seasons} temp.`
                    : 'Serie'
                  : item.duration_minutes
                    ? `${item.duration_minutes} min`
                    : 'Película',
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <article
                  key={key}
                  className="catalog-card is-clickable"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedDetail(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDetail(item);
                    }
                  }}
                >
                  <div
                    className={`catalog-poster ${safeCover ? 'has-cover' : ''}`}
                    style={{
                      background: item.accent || getCardGradient(item.title, idx),
                    }}
                  >
                    {safeCover ? (
                      <img
                        src={safeCover}
                        alt={item.title}
                        className="catalog-poster-img"
                        loading="lazy"
                        onError={() => {
                          setBrokenPosters((prev) => {
                            const next = new Set(prev);
                            next.add(pKey);
                            return next;
                          });
                        }}
                      />
                    ) : (
                      <div className="catalog-poster-art" aria-hidden="true">
                        <div className="catalog-poster-frame">
                          <div className="catalog-poster-emblem">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                              <rect
                                x="3"
                                y="5"
                                width="18"
                                height="14"
                                rx="2.5"
                                stroke="currentColor"
                                strokeWidth="1.6"
                              />
                              <path
                                d="M7 5V19M17 5V19M3 9.5H7M17 9.5H21M3 14.5H7M17 14.5H21"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              />
                            </svg>
                          </div>
                          <span className="catalog-poster-monogram">
                            {getPosterMonogram(item.title)}
                          </span>
                          <span className="catalog-poster-stamp">
                            {item.year || (item.category === 'series' ? 'SERIE' : 'CINE')}
                          </span>
                        </div>
                      </div>
                    )}

                    <span className="catalog-type-badge">
                      {item.category === 'series' ? 'Serie' : 'Película'}
                    </span>

                    {roomEntry && (
                      <span className="catalog-room-badge">
                        {roomEntry.status === 'completed' ? 'Vista ✓' : 'En tu sala ✓'}
                      </span>
                    )}
                  </div>

                  <div className="catalog-card-body">
                    <h3 className="catalog-card-title">{item.title}</h3>
                    <div className="catalog-card-meta">{metaLine}</div>

                    {Array.isArray(item.genres) && item.genres.length > 0 && (
                      <div className="catalog-genres-row">
                        {item.genres.slice(0, 2).map((g) => (
                          <span key={g} className="catalog-genre-pill">
                            {g}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="catalog-card-synopsis">
                      {item.synopsis || 'Ficha disponible en el catálogo compartido.'}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Paginación del catálogo">
              <button
                type="button"
                className="mini-btn"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
              >
                ← Anterior
              </button>

              <div className="catalog-page-numbers">
                {getVisiblePageNumbers(safePage, totalPages).map((entry, idx) =>
                  entry === '...' ? (
                    <span key={`dots-${idx}`} className="catalog-page-dots">
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      className={`mini-btn catalog-page-btn ${safePage === entry ? 'is-equipped-btn' : ''}`}
                      onClick={() => goToPage(entry)}
                    >
                      {entry}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                className="mini-btn"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
              >
                Siguiente →
              </button>
            </nav>
          )}
        </>
      )}

      {selectedDetail &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setSelectedDetail(null)}
          >
            <div
              className="liquid-card modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header-row">
                <div className="modal-header-info">
                  <div className="hero-eyebrow">
                    {selectedDetail.category === 'series' ? 'Serie' : 'Película'}
                    {selectedDetail.year ? ` · ${selectedDetail.year}` : ''}
                  </div>
                  <h3 className="panel-title">{selectedDetail.title}</h3>
                </div>
                <button
                  type="button"
                  className="mini-btn modal-close-btn"
                  onClick={() => setSelectedDetail(null)}
                >
                  Cerrar
                </button>
              </div>

              {getResolvedCover(selectedDetail) && (
                <img
                  src={getResolvedCover(selectedDetail)}
                  alt={selectedDetail.title}
                  className="catalog-modal-poster"
                />
              )}

              {Array.isArray(selectedDetail.genres) && selectedDetail.genres.length > 0 && (
                <div className="filter-pills">
                  {selectedDetail.genres.map((g) => (
                    <span key={g} className="chip">
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <p className="hero-copy">
                {selectedDetail.synopsis || 'Sin sinopsis disponible todavía.'}
              </p>

              <div className="hero-actions">
                {(() => {
                  const detailRoomEntry =
                    (selectedDetail.id && roomItemByCatalogId.get(selectedDetail.id)) ||
                    roomItemByCatalogId.get(`title:${normalizeTitleKey(selectedDetail.title)}`) ||
                    null;

                  if (detailRoomEntry) {
                    return (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          setSelectedDetail(null);
                          onNavigate('rooms');
                        }}
                      >
                        Ver en mi sala
                      </button>
                    );
                  }

                  return (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        const target = selectedDetail;
                        setSelectedDetail(null);
                        handleAddCatalogOrRoom(target);
                      }}
                    >
                      {activeRoom
                        ? `Guardar en «${activeRoom.name}»`
                        : 'Guardar en el catálogo'}
                    </button>
                  );
                })()}

                {isAdmin && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      const target = selectedDetail;
                      setSelectedDetail(null);
                      openPosterEditor(target);
                    }}
                  >
                    Cambiar portada
                  </button>
                )}

                {getSafeHref(selectedDetail.wiki_url) && (
                  <a
                    className="btn-secondary"
                    href={getSafeHref(selectedDetail.wiki_url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver ficha externa
                  </a>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {isAdmin &&
        posterEditorItem &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !savingPoster && setPosterEditorItem(null)}
          >
            <div
              className="liquid-card modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header-row">
                <div className="modal-header-info">
                  <div className="hero-eyebrow">Administrador · Portada</div>
                  <h3 className="panel-title">{posterEditorItem.title}</h3>
                </div>
                <button
                  type="button"
                  className="mini-btn modal-close-btn"
                  disabled={savingPoster}
                  onClick={() => setPosterEditorItem(null)}
                >
                  Cerrar
                </button>
              </div>

              {posterError && (
                <div className="form-alert is-error" role="status">
                  {posterError}
                </div>
              )}

              <div className="custom-list-box poster-upload-box">
                <div className="search-result-title">Opción 1 · Subir foto desde tu dispositivo</div>
                <p className="panel-subtitle">
                  Sube un póster en JPG, PNG o WebP (máx. 4 MB). Quedará guardado en el catálogo
                  para todos.
                </p>
                <label className="btn-primary avatar-upload-label">
                  {savingPoster ? 'Subiendo imagen…' : 'Elegir imagen y guardar'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    hidden
                    disabled={savingPoster}
                    onChange={handleAdminPosterFileUpload}
                  />
                </label>
              </div>

              <form
                className="auth-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  persistAdminCover(posterEditorItem, posterUrlInput.trim());
                }}
              >
                <div className="field-group">
                  <label className="field-label" htmlFor="admin-poster-url">
                    Opción 2 · Pegar enlace directo de imagen (https://…)
                  </label>
                  <input
                    id="admin-poster-url"
                    type="url"
                    className="field-input"
                    placeholder="https://ejemplo.com/poster.jpg"
                    value={posterUrlInput}
                    onChange={(e) => setPosterUrlInput(e.target.value)}
                    disabled={savingPoster}
                  />
                </div>

                <div className="hero-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingPoster || !posterUrlInput.trim()}
                  >
                    {savingPoster ? 'Guardando…' : 'Guardar enlace'}
                  </button>

                  {getResolvedCover(posterEditorItem) && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={savingPoster}
                      onClick={() => persistAdminCover(posterEditorItem, '')}
                    >
                      Quitar portada
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}