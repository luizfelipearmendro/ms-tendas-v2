import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { clientes } from '../data/clientes';
import { TentMark } from './Logo';
import { cn } from '../lib/utils';

const ease = [0.22, 1, 0.36, 1];

// Todas as fotos em sequência, para passar de um cliente ao outro na foto ampliada.
const fotos = clientes.flatMap((c) => c.fotos.map((src) => ({ src, nome: c.nome })));
const primeiraFoto = (cliente) => fotos.findIndex((f) => f.nome === cliente.nome);

// Logo em cinza; com o mouse ganha cor. Clicar abre a foto da tenda montada no cliente.
// `copia` marca a segunda volta da faixa: fica fora do leitor de tela e do Tab.
const LogoItem = ({ cliente, copia, onOpen }) => {
  const temFoto = cliente.fotos.length > 0;
  const logo = (
    <img
      src={cliente.logo}
      alt={copia ? '' : cliente.nome}
      loading="lazy"
      className={cn(
        cliente.h,
        cliente.escurecer && 'brightness-[.6] group-hover/logo:brightness-100',
        'w-auto max-w-[11rem] object-contain opacity-55 grayscale transition duration-300 ease-out-expo',
        'group-hover/logo:scale-110 group-hover/logo:opacity-100 group-hover/logo:grayscale-0',
        'group-focus-visible/logo:opacity-100 group-focus-visible/logo:grayscale-0'
      )}
    />
  );

  return (
    <li className={cn('flex shrink-0 px-5 sm:px-8', copia && 'motion-reduce:hidden')} aria-hidden={copia || undefined}>
      {temFoto ? (
        <button
          type="button"
          onClick={() => onOpen(primeiraFoto(cliente))}
          tabIndex={copia ? -1 : undefined}
          aria-label={copia ? undefined : `${cliente.nome}: ver a tenda que montamos`}
          className="group/logo flex h-28 items-center justify-center rounded-2xl px-3"
        >
          {logo}
        </button>
      ) : (
        <div className="group/logo flex h-28 items-center justify-center px-3">{logo}</div>
      )}
    </li>
  );
};

const FotoAmpliada = ({ index, onClose, onChange }) => {
  const foto = fotos[index];
  const prev = useCallback(() => onChange((index - 1 + fotos.length) % fotos.length), [index, onChange]);
  const next = useCallback(() => onChange((index + 1) % fotos.length), [index, onChange]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, prev, next]);

  const navBtn = 'absolute z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-ink';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/95 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Tenda montada em ${foto.nome}`}
    >
      <button type="button" onClick={onClose} className={cn(navBtn, 'right-4 top-4')} aria-label="Fechar">
        <X size={24} />
      </button>
      <button type="button" onClick={(e) => { e.stopPropagation(); prev(); }} className={cn(navBtn, 'left-2 md:left-6')} aria-label="Foto anterior">
        <ChevronLeft size={24} />
      </button>
      <figure className="flex w-full max-w-5xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
        <AnimatePresence mode="wait">
          <motion.img
            key={foto.src}
            src={foto.src}
            alt={`Tenda da MS Tendas montada em ${foto.nome}`}
            initial={{ opacity: 0, clipPath: 'polygon(50% 0%, 50% 0%, 100% 100%, 0% 100%)' }}
            animate={{ opacity: 1, clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease }}
            className="h-auto max-h-[78vh] w-auto max-w-full rounded-[1.5rem]"
          />
        </AnimatePresence>
        <figcaption className="mt-5 flex items-center gap-3 text-white">
          <TentMark className="h-5 w-5 text-coral" />
          <span className="font-display text-lg font-bold">{foto.nome}</span>
          <span className="text-sm text-white/50">{index + 1} / {fotos.length}</span>
        </figcaption>
      </figure>
      <button type="button" onClick={(e) => { e.stopPropagation(); next(); }} className={cn(navBtn, 'right-2 md:right-6')} aria-label="Próxima foto">
        <ChevronRight size={24} />
      </button>
    </motion.div>
  );
};

// Faixa infinita: a lista é renderizada duas vezes e anda -50%, então o fim encontra o começo sem salto.
// Para quando o mouse está sobre ela. Com movimento reduzido, as logos ficam paradas, em linhas centralizadas.
const ClientLogos = () => {
  const [aberta, setAberta] = useState(null);
  const fechar = useCallback(() => setAberta(null), []);

  return (
    <section aria-labelledby="clientes-titulo" className="pb-10 pt-20 lg:pb-12 lg:pt-24">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ duration: 0.8, ease }}
        className="mx-auto max-w-7xl px-5 sm:px-8"
      >
        <p className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.18em] text-lona">
          <TentMark className="h-5 w-5" />
          Clientes
        </p>
        <h2 id="clientes-titulo" className="font-display text-[clamp(2.2rem,4.8vw,4rem)] font-extrabold leading-[1] tracking-tight">
          Já montamos para eles.
        </h2>
      </motion.div>

      <div className="group/faixa relative mt-10 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] motion-reduce:[mask-image:none]">
        <ul className="flex w-max animate-marquee items-center group-hover/faixa:[animation-play-state:paused] group-focus-within/faixa:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center">
          {clientes.map((c) => (
            <LogoItem key={c.nome} cliente={c} onOpen={setAberta} />
          ))}
          {clientes.map((c) => (
            <LogoItem key={`copia-${c.nome}`} cliente={c} copia onOpen={setAberta} />
          ))}
        </ul>
      </div>

      <AnimatePresence>
        {aberta !== null && <FotoAmpliada index={aberta} onClose={fechar} onChange={setAberta} />}
      </AnimatePresence>
    </section>
  );
};

export default ClientLogos;
