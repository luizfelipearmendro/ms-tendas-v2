// Logos em /public/images/clientes. `h` ajusta a altura de cada logo para que todas pareçam do mesmo tamanho;
// `escurecer` compensa logos claras, que ficariam apagadas em tons de cinza.
// `fotos`: tendas montadas no cliente (abrem ao clicar na logo). Cliente sem foto fica só com a logo.
export const clientes = [
  { nome: 'Saúde Livre', logo: '/images/clientes/saude-livre.png', h: 'h-11', escurecer: true, fotos: ['/images/cliente-saude-livre.jpg'] },
  { nome: 'Vivart', logo: '/images/clientes/vivart.png', h: 'h-9', fotos: ['/images/cliente-vivart.jpg'] },
  { nome: 'Sefaz', logo: '/images/clientes/sefaz-mt.png', h: 'h-12', fotos: ['/images/cliente-sefaz.jpg', '/images/cliente-sefaz-2.jpg'] },
  { nome: 'Komatsu', logo: '/images/clientes/komatsu.svg', h: 'h-6', fotos: ['/images/cliente-komatsu.jpg'] },
  { nome: 'Polícia Rodoviária Federal', logo: '/images/clientes/prf.png', h: 'h-14', escurecer: true, fotos: ['/images/tenda4.jpg'] },
  { nome: 'Uniodonto', logo: '/images/clientes/uniodonto.png', h: 'h-10', fotos: ['/images/cliente-uniodonto.jpg'] },
  { nome: 'Fazenda Experimental UFMT', logo: '/images/clientes/ufmt.png', h: 'h-14', fotos: ['/images/cliente-fazenda-ufmt.jpg'] },
  { nome: 'Unic', logo: '/images/clientes/unic.png', h: 'h-14', fotos: ['/images/cliente-unic.jpg'] },
  { nome: 'Aeroporto de Santo Antônio', logo: '/images/clientes/aeroporto-santo-antonio.svg', h: 'h-11', fotos: ['/images/cliente-aeroporto-santo-antonio.jpg'] },
  { nome: 'Sicredi', logo: '/images/clientes/sicredi.png', h: 'h-9', fotos: [] },
  { nome: 'Arena Pantanal', logo: '/images/clientes/arena-pantanal.png', h: 'h-14', fotos: ['/images/tenda1.jpg', '/images/tenda2.jpg'] },
  { nome: 'TV Brasil Oeste', logo: '/images/clientes/tbo.png', h: 'h-12', fotos: ['/images/cliente-tbo.jpg'] },
];
