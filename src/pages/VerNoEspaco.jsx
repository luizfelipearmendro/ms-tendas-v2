import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, MessageCircle, Smartphone } from 'lucide-react';
import PageHero from '../components/PageHero';
import Button from '../components/Button';
import { tendas } from '../data/tendas';
import { getWhatsAppUrl } from '../config/site';
import { cn } from '../lib/utils';

// Visualizador 3D/AR do Google, carregado só nesta página (e só no navegador).
// Atenção: `ar` precisa ser {true}; o React 19 passa como propriedade e "" desligaria o AR.
// WebXR primeiro: roda dentro do Chrome. O Scene Viewer depende do app Google e, num teste real,
// o botão não abriu nada; fica só como reserva. No celular o WebXR mantém escala 1:1 (a tenda só
// "flutua" na frente da câmera até achar o chão e então desce).
const MODEL_VIEWER_SRC = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js';

const semInscricao = () => () => {};

function useModelViewer() {
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let script = document.querySelector(`script[src="${MODEL_VIEWER_SRC}"]`);
    if (!script && !window.customElements?.get('model-viewer')) {
      script = document.createElement('script');
      script.type = 'module';
      script.src = MODEL_VIEWER_SRC;
      document.head.appendChild(script);
    }
    window.customElements?.whenDefined('model-viewer').then(() => setPronto(true));
  }, []);
  return pronto;
}

const passos = [
  'Escolha o tamanho da tenda.',
  'Toque em "Ver no meu espaço" e permita o uso da câmera.',
  'Antes da tenda aparecer, mova o celular devagar de um lado para o outro, apontando para o chão, por uns 5 segundos. É assim que ele calcula o tamanho real.',
  'A tenda aparece no ar e desce até o chão. Arraste para posicionar e ande em volta.',
];

// Gerador de QR code (MIT), carregado só quando a página é aberta no computador
const QR_SRC = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';

function QrCode({ url }) {
  const [caminho, setCaminho] = useState(null);
  useEffect(() => {
    let ativo = true;
    const gerar = () => {
      if (!ativo || !window.qrcode) return;
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      setCaminho({ n, d });
    };
    let script = document.querySelector(`script[src="${QR_SRC}"]`);
    if (window.qrcode) gerar();
    else {
      if (!script) {
        script = document.createElement('script');
        script.src = QR_SRC;
        document.head.appendChild(script);
      }
      script.addEventListener('load', gerar);
    }
    return () => {
      ativo = false;
      script?.removeEventListener('load', gerar);
    };
  }, [url]);

  if (!caminho) return <div className="h-40 w-40 animate-pulse rounded-xl bg-white" />;
  return (
    <svg
      viewBox={`-2 -2 ${caminho.n + 4} ${caminho.n + 4}`}
      className="h-40 w-40 shrink-0 rounded-xl bg-white"
      role="img"
      aria-label="QR code para abrir esta página no celular"
      shapeRendering="crispEdges"
    >
      <path d={caminho.d} fill="#111827" />
    </svg>
  );
}

const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

// Google Analytics (gtag do index.html), se estiver carregado
const registrar = (evento, dados) => window.gtag?.('event', evento, dados);

const VerNoEspaco = () => {
  const pronto = useModelViewer();
  const viewer = useRef(null);
  // O tamanho vem do link (?tamanho=4x4). Só é lido após a hidratação, porque o HTML pré-renderizado é sempre o 3x3.
  const [params, setParams] = useSearchParams();
  const hidratado = useSyncExternalStore(semInscricao, () => true, () => false);
  const pedido = hidratado ? params.get('tamanho') : null;
  const tamanho = tendas.some((t) => t.id === pedido) ? pedido : tendas[0].id;
  const setTamanho = (id) => setParams({ tamanho: id }, { replace: true, preventScrollReset: true });
  const [temAR, setTemAR] = useState(null);
  const [falhouAR, setFalhouAR] = useState(false);
  const tenda = tendas.find((t) => t.id === tamanho);

  useEffect(() => {
    const el = viewer.current;
    if (!pronto || !el) return;
    const checar = () => setTemAR(Boolean(el.canActivateAR));
    const status = (e) => {
      const s = e.detail?.status;
      const dados = { tamanho: el.src.match(/tenda-(\dx\d)/)?.[1] };
      if (s === 'session-started') {
        setFalhouAR(false);
        registrar('ar_aberto', dados);
      }
      if (s === 'failed') {
        setFalhouAR(true);
        registrar('ar_falhou', dados);
      }
    };
    el.addEventListener('load', checar);
    el.addEventListener('ar-status', status);
    return () => {
      el.removeEventListener('load', checar);
      el.removeEventListener('ar-status', status);
    };
  }, [pronto]);

  return (
    <>
      <PageHero
        eyebrow="Ver no meu espaço"
        title="Veja se a tenda cabe."
        subtitle="Aponte a câmera do celular para o local do evento e veja a tenda em tamanho real, antes de alugar."
      />

      <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-32 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-lona-sky sm:aspect-[4/3]">
            {pronto ? (
              <model-viewer
                ref={viewer}
                src={`/models/tenda-${tamanho}.glb`}
                alt={`Modelo 3D da ${tenda.title} em tamanho real`}
                ar={true}
                ar-modes="webxr scene-viewer quick-look"
                ar-scale="fixed"
                ar-placement="floor"
                camera-controls=""
                touch-action="pan-y"
                auto-rotate=""
                shadow-intensity="1"
                camera-orbit="35deg 72deg auto"
                style={{ width: '100%', height: '100%', background: 'transparent' }}
              >
                <button
                  slot="ar-button"
                  type="button"
                  onClick={() => registrar('ar_clique', { tamanho })}
                  className="absolute bottom-5 left-1/2 inline-flex h-14 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-lona px-7 font-semibold text-white shadow-lg"
                >
                  <Smartphone size={18} /> Ver no meu espaço
                </button>
              </model-viewer>
            ) : (
              <div className="flex h-full items-center justify-center text-lona">
                <Box className="animate-pulse" size={48} />
              </div>
            )}
          </div>

          <div role="radiogroup" aria-label="Tamanho da tenda" className="mt-6 flex gap-3">
            {tendas.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={t.id === tamanho}
                onClick={() => setTamanho(t.id)}
                className={cn(
                  'flex-1 rounded-2xl border-2 px-4 py-3 text-left transition-colors',
                  t.id === tamanho ? 'border-lona bg-lona text-white' : 'border-ink/10 hover:border-lona'
                )}
              >
                <span className="block font-display text-2xl font-extrabold">{t.id.replace('x', '×')}</span>
                <span className={cn('text-sm', t.id === tamanho ? 'text-white/80' : 'text-ink-soft')}>{t.metros * t.metros} m²</span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          {temAR === false &&
            (isMobile() ? (
              <p className="mb-8 rounded-2xl bg-coral/15 p-5 font-medium">
                Este celular ou navegador não tem suporte à câmera em realidade aumentada. Tente pelo Chrome (Android) ou
                Safari (iPhone), ou chame a gente no WhatsApp que ajudamos a escolher o tamanho.
              </p>
            ) : (
              <div className="mb-8 flex flex-col items-center gap-5 rounded-2xl bg-lona-sky p-5 sm:flex-row">
                <QrCode url={`${window.location.origin}/ver-no-meu-espaco?tamanho=${tamanho}`} />
                <p className="font-medium">
                  <strong className="block font-display text-xl font-extrabold">Abra no celular</strong>
                  Aponte a câmera do celular para o QR code e veja a {tenda.title} no seu espaço. Aqui no computador, dá para
                  girar o modelo 3D com o mouse.
                </p>
              </div>
            ))}
          {falhouAR && (
            <p role="alert" className="mb-8 rounded-2xl bg-coral/15 p-5 font-medium">
              Não foi possível abrir a câmera. Confira se o navegador tem permissão para usar a câmera e tente de novo.
            </p>
          )}

          <h2 className="font-display text-3xl font-extrabold">Como usar</h2>
          <ol className="mt-6 space-y-4">
            {passos.map((p, i) => (
              <li key={p} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lona-sky font-bold text-lona">{i + 1}</span>
                <span className="pt-1 text-lg">{p}</span>
              </li>
            ))}
          </ol>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-ink/10 pt-8">
            <div>
              <dt className="text-sm text-ink-soft">Chão</dt>
              <dd className="font-display text-xl font-extrabold">{tenda.metros} × {tenda.metros} m</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Pé-direito</dt>
              <dd className="font-display text-xl font-extrabold">2,50 m</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Topo</dt>
              <dd className="font-display text-xl font-extrabold">3,80 m</dd>
            </div>
          </dl>

          <h3 className="mt-10 font-display text-xl font-extrabold">Como saber se cabe</h3>
          <ul className="mt-4 space-y-3 text-ink-soft">
            <li>
              <strong className="text-ink">Olhe o contorno azul no chão:</strong> é a área exata da tenda. Se ele passa por cima
              de um carro, muro, árvore ou vaso, aquele objeto fica dentro da tenda.
            </li>
            <li>
              <strong className="text-ink">Confie no chão, não no telhado:</strong> o celular não percebe o que está na frente,
              então a tenda virtual aparece por cima dos objetos mesmo quando eles estariam na frente dela.
            </li>
            <li>
              <strong className="text-ink">Plaquinhas com a medida:</strong> mostram a largura de cada lado e o pé-direito de 2,50 m.
            </li>
            <li>
              <strong className="text-ink">Tenda parecendo pequena?</strong> Feche, aponte para o chão, mova o celular de um lado
              para o outro por alguns segundos e abra de novo. Com pouca luz ou piso muito liso, a medida fica menos precisa.
            </li>
            <li>
              Em asfalto ou concreto, cada pé leva um tambor ao lado: deixe uma folga em volta.
            </li>
          </ul>

          <Button
            href={getWhatsAppUrl(`Olá! Vi a ${tenda.title} no meu espaço pelo site e gostaria de um orçamento.`)}
            variant="whatsapp"
            icon={<MessageCircle size={18} />}
            className="mt-8"
            onClick={() => registrar('orcamento_ar', { tamanho })}
          >
            Cabe! Quero orçar
          </Button>
        </div>
      </section>
    </>
  );
};

export default VerNoEspaco;
