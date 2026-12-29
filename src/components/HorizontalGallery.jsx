import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { TentMark } from './Logo';
import { cn } from '../lib/utils';

// A fila começa alinhada com o título (container max-w-7xl com px-8).
const alignLeft = 'max(2rem, calc((100vw - 80rem) / 2 + 2rem))';

// Todas as fotos com a mesma altura; a largura alterna para dar ritmo sem desalinhar.
const sizeClass = (i) =>
  i % 2 === 0 ? 'h-[22rem] w-[16rem] lg:h-[28rem] lg:w-[21rem]' : 'h-[22rem] w-[21rem] lg:h-[28rem] lg:w-[34rem]';

const Caption = ({ children }) =>
  children ? (
    <figcaption className="absolute left-4 top-4 rounded-full bg-white/90 px-3.5 py-1.5 font-display text-sm font-bold text-ink shadow-sm backdrop-blur">
      {children}
    </figcaption>
  ) : null;

// Cartão final da fila: leva para a galeria completa.
const EndCard = ({ to, label, className }) => (
  <Link
    to={to}
    className={cn(
      'group relative flex shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[1.75rem] bg-lona p-7 text-white transition-colors duration-300 hover:bg-lona-deep',
      'h-[22rem] w-[16rem] lg:h-[28rem] lg:w-[21rem]',
      className
    )}
  >
    <TentMark className="h-12 w-12 text-coral" />
    <span>
      <span className="block font-display text-3xl font-extrabold leading-[1.05] tracking-tight">{label}</span>
      <span className="mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-white text-lona transition-transform duration-300 ease-out-expo group-hover:translate-x-2">
        <ArrowRight size={20} />
      </span>
    </span>
  </Link>
);

// Desktop: a seção fica presa na tela e as fotos correm de lado conforme a rolagem,
// com a foto deslizando um pouco dentro da moldura (profundidade) e uma barra de progresso.
// Celular / movimento reduzido: carrossel nativo com rolagem horizontal e snap.
const HorizontalGallery = ({ images, header, endLink }) => {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [distance, setDistance] = useState(0);
  const [current, setCurrent] = useState(1);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const imgX = useTransform(scrollYProgress, [0, 1], ['6%', '-6%']);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setCurrent(Math.min(images.length, Math.max(1, Math.round(v * (images.length - 1)) + 1)));
  });

  useEffect(() => {
    const measure = () => {
      if (!trackRef.current) return;
      setDistance(Math.max(0, trackRef.current.scrollWidth - window.innerWidth));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const pad = (n) => String(n).padStart(2, '0');

  return (
    <>
      {/* Desktop com movimento */}
      {!reduce && (
        <section ref={sectionRef} className="relative hidden h-[260vh] lg:block">
          <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
            <div className="mx-auto mb-10 w-full max-w-7xl px-8">{header}</div>
            <motion.div
              ref={trackRef}
              style={{ x, paddingLeft: alignLeft, paddingRight: alignLeft }}
              className="flex w-max items-center gap-6 will-change-transform"
            >
              {images.map((img, i) => (
                <figure key={img.src} className={cn('relative shrink-0 overflow-hidden rounded-[1.75rem]', sizeClass(i))}>
                  <motion.img
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    style={{ x: imgX, scale: 1.15 }}
                    className="h-full w-full object-cover will-change-transform"
                  />
                  <Caption>{img.title}</Caption>
                </figure>
              ))}
              {endLink && <EndCard {...endLink} />}
            </motion.div>

            <div className="mx-auto mt-10 flex w-full max-w-7xl items-center gap-5 px-8">
              <span className="font-display text-sm font-bold tabular-nums text-ink">
                {pad(current)} <span className="text-ink-soft">/ {pad(images.length)}</span>
              </span>
              <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-ink/10">
                <motion.span style={{ scaleX: scrollYProgress }} className="absolute inset-0 origin-left rounded-full bg-lona" />
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Celular (e desktop com movimento reduzido) */}
      <section className={reduce ? 'py-24' : 'py-24 lg:hidden'}>
        <div className="mx-auto mb-10 max-w-7xl px-5 sm:px-8">{header}</div>
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 sm:px-8 [scrollbar-width:none]">
          {images.map((img, i) => (
            <figure key={img.src} className={cn('relative shrink-0 snap-start overflow-hidden rounded-[1.75rem]', sizeClass(i))}>
              <img src={img.src} alt={img.alt} loading="lazy" className="h-full w-full object-cover" />
              <Caption>{img.title}</Caption>
            </figure>
          ))}
          {endLink && <EndCard {...endLink} />}
        </div>
      </section>
    </>
  );
};

export default HorizontalGallery;
