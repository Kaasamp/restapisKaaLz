export interface EndpointDoc {
  method: 'GET' | 'POST';
  path: string;
  description: string;
}

export interface ProviderDoc {
  id: string;
  name: string;
  tag: string;
  recommended?: boolean;
  endpoints: EndpointDoc[];
}

export const API_DOCS: Record<string, ProviderDoc[]> = {
  anime: [
    {
      id: 'samehadaku',
      name: 'Samehadaku',
      tag: '#samehadaku',
      endpoints: [
        { method: 'GET', path: '/api/samehadaku', description: 'Info provider Samehadaku.' },
        { method: 'GET', path: '/api/samehadaku/latest', description: 'Daftar anime terbaru.' },
        { method: 'GET', path: '/api/samehadaku/search?q=naruto', description: 'Cari anime berdasarkan judul.' },
        { method: 'GET', path: '/api/samehadaku/detail/:slug', description: 'Detail anime & episode.' },
        { method: 'GET', path: '/api/samehadaku/watch/:slug', description: 'Link nonton / streaming.' },
      ],
    },
    {
      id: 'otakudesu',
      name: 'Otakudesu',
      tag: '#otakudesu',
      recommended: true,
      endpoints: [
        { method: 'GET', path: '/api/otakudesu', description: 'Info provider Otakudesu.' },
        { method: 'GET', path: '/api/otakudesu/latest', description: 'Daftar anime terbaru.' },
        { method: 'GET', path: '/api/otakudesu/detail/:slug', description: 'Detail anime berdasarkan slug.' },
        { method: 'GET', path: '/api/otakudesu/watch/:slug', description: 'Detail episode & server.' },
      ],
    },
  ],
  drama: [
    {
      id: 'melolo',
      name: 'Melolo',
      tag: '#melolo',
      recommended: true,
      endpoints: [
        { method: 'GET', path: '/api/melolo?page=1', description: 'Katalog drama Melolo.' },
        { method: 'GET', path: '/api/melolo?q=cinta', description: 'Cari drama berdasarkan judul.' },
        { method: 'GET', path: '/api/melolo/detail/:slug', description: 'Detail drama & daftar episode.' },
        { method: 'GET', path: '/api/melolo/watch/:slug?ep=1', description: 'URL video streaming episode.' },
      ],
    },
  ],
};