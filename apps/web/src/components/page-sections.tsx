import { animate, motion, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { SPRING_LAYOUT } from "@/lib/ease";
import { Button } from "@pokedata/ui/components/button";
import { createLink } from "@tanstack/react-router";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { Deferred } from "@/components/deferred";
import { SubSections } from "@/components/section";

export type PageSection<Id extends string = string> = {
  id: Id;
  /** Nom court, sur la barre de raccourcis. */
  label: string;
  /** Titre de la partie dans la page ; le nom court à défaut. */
  title?: string;
  content: ReactNode;
  /** Contenu lourd, construit à l'approche de l'écran. */
  deferred?: boolean;
};

const sectionId = (id: string) => `partie-${id}`;
const scrollerOf = (element: Element) => element.closest("[data-scroll-restoration-id]");
/** Hauteur de la barre de raccourcis, avec un peu d'air : ce qui passe au-dessus est lu. */
const BAR_HEIGHT = 96;
/** Dernière partie lue dans chaque zone de défilement : la fiche suivante s'y ouvre. */
const lastRead = new WeakMap<Element, { id: string; top: number }>();
/** Le haut des parties est passé au-dessus de l'écran : la barre est collée. */
const isPast = (container: Element, scroller: Element) =>
  container.getBoundingClientRect().top < scroller.getBoundingClientRect().top;
/** Gestes qui rendent la main au lecteur pendant qu'une partie se cale. */
const USER_GESTURES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Lien du routeur vers une partie. Le routeur marque comme « courante » la partie écrite dans
 * l'adresse ; ici, c'est celle qu'on lit qui doit l'être, et elle change au défilement.
 */
export const SectionLink = createLink(function SectionAnchor({
  children,
  ...props
}: ComponentProps<"a"> & { "data-current"?: boolean }) {
  return (
    <a {...props} aria-current={props["data-current"] ? "location" : undefined}>
      {children}
    </a>
  );
});

/**
 * Longue fiche sur une seule page : tout se suit, et une barre collée en haut mène à chaque partie
 * en montrant où l'on en est. Rien n'est caché derrière un onglet.
 */
export function PageSections<Id extends string>({
  label,
  sections,
  target,
  link,
  reminder,
}: {
  /** Nom de la barre de raccourcis. */
  label: string;
  sections: PageSection<Id>[];
  /** Partie demandée par l'adresse : la fiche s'ouvre à sa hauteur. */
  target: Id | undefined;
  /** `SectionLink` qui inscrit une partie dans l'adresse. */
  link: (id: Id) => ReactElement;
  /** Rappel de la fiche ouverte, une fois son en-tête hors de l'écran. Purement visuel. */
  reminder: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState<Id>(target ?? sections[0]!.id);
  const [stuck, setStuck] = useState(false);
  // Tout est construit au premier saut : une partie ne se place juste que si celles qui la
  // précèdent ont leur vraie hauteur.
  const [complete, setComplete] = useState(target !== undefined && target !== sections[0]?.id);
  const [jump, setJump] = useState<{ id: Id; animate: boolean } | null>(
    complete && target ? { id: target, animate: false } : null,
  );
  // Les deux repères visent directement la destination, sans éclairer chaque partie traversée.
  const active = jump?.id ?? visible;
  const ids = sections.map((section) => section.id).join(" ");

  const goTo = useCallback((id: Id, animate = true) => {
    setComplete(true);
    setJump({ id, animate });
  }, []);

  useLayoutEffect(() => {
    if (!jump || !root.current) return;
    const container = root.current;
    const scroller = scrollerOf(container);
    const section = container.querySelector(`#${sectionId(jump.id)}`);
    if (!scroller || !section) return;

    const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
    let frame = 0;
    let animation: AnimationPlaybackControls | undefined;
    let destination: number | undefined;
    const align = () => {
      const offset = section.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const top = Math.max(
        0,
        Math.min(
          scroller.scrollTop + offset - margin,
          scroller.scrollHeight - scroller.clientHeight,
        ),
      );
      // ResizeObserver rappelle aussi à la première mesure. Ne pas relancer un ressort en cours.
      if (destination !== undefined && Math.abs(top - destination) < 1) return;
      destination = top;
      cancelAnimationFrame(frame);
      animation?.stop();
      if (!jump.animate || reduce || Math.abs(top - scroller.scrollTop) < 1) {
        scroller.scrollTop = top;
        return;
      }

      // Attendre la mise en page des tableaux différés avant de démarrer le ressort.
      frame = requestAnimationFrame(() => {
        // Une longue liste d'attaques peut mesurer plusieurs dizaines d'écrans.
        const distance = top - scroller.scrollTop;
        const start =
          Math.abs(distance) > 2 * scroller.clientHeight
            ? top - Math.sign(distance) * scroller.clientHeight
            : scroller.scrollTop;
        animation = animate(start, top, {
          type: "spring",
          stiffness: 290,
          damping: 34,
          restDelta: 0.5,
          restSpeed: 6,
          onUpdate: (position) => {
            scroller.scrollTop = position;
          },
        });
      });
    };
    align();

    // Les données d'une partie arrivent parfois après : on la garde en place un court moment.
    const observer = new ResizeObserver(align);
    observer.observe(container);
    const stop = () => {
      cancelAnimationFrame(frame);
      animation?.stop();
      observer.disconnect();
      clearTimeout(timer);
      for (const gesture of USER_GESTURES) scroller.removeEventListener(gesture, interrupt);
    };
    const interrupt = () => {
      stop();
      setJump(null);
    };
    const timer = setTimeout(interrupt, 1500);
    for (const gesture of USER_GESTURES) {
      scroller.addEventListener(gesture, interrupt, { passive: true });
    }
    return stop;
  }, [jump, reduce]);

  // Passer à la fiche voisine au milieu de la page garde la partie lue. Un lien ordinaire, lui,
  // remonte en haut : à l'image suivante, on sait lequel des deux vient d'arriver.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const container = root.current;
      const scroller = container && scrollerOf(container);
      const last = scroller && lastRead.get(scroller);
      if (!last || !ids.split(" ").includes(last.id)) return;
      const reachable = Math.min(last.top, scroller.scrollHeight - scroller.clientHeight);
      const kept = Math.abs(scroller.scrollTop - reachable) < 2;
      if (kept && isPast(container, scroller)) goTo(last.id as Id, false);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'arrivée sur la fiche
  }, []);

  useEffect(() => {
    const container = root.current;
    const scroller = container && scrollerOf(container);
    if (!container || !scroller) return;
    const all = ids.split(" ");
    const parts = all.map((id) => container.querySelector(`#${sectionId(id)}`));
    let frame = 0;
    const read = () => {
      frame = 0;
      const top = scroller.getBoundingClientRect().top;
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      let index = parts.length - 1;
      if (!atEnd || scroller.scrollTop === 0) {
        while (
          index > 0 &&
          (parts[index]?.getBoundingClientRect().top ?? Infinity) > top + BAR_HEIGHT
        ) {
          index--;
        }
      }
      const id = all[index] as Id;
      setVisible(id);
      setStuck(isPast(container, scroller));
      lastRead.set(scroller, { id, top: scroller.scrollTop });
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    // La mise en colonnes peut changer la partie visible sans changer scrollTop.
    const resize = new ResizeObserver(onScroll);
    resize.observe(container);
    resize.observe(scroller);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      resize.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ids]);

  return (
    <div ref={root} className="flex flex-col gap-3">
      <div
        data-stuck={stuck || undefined}
        className="sticky top-0 z-20 -mx-3 flex items-center gap-3 border-b bg-background/95 px-3 pt-2 backdrop-blur-md"
      >
        <SectionLinks label={label} sections={sections} active={active} link={link} goTo={goTo} />
        {stuck ? (
          <div
            aria-hidden="true"
            className="ml-auto flex shrink-0 animate-in items-center gap-2 text-lg display duration-150 fade-in-0 motion-reduce:animate-none @max-2xl:hidden"
          >
            {reminder}
          </div>
        ) : null}
      </div>
      <div className="flex items-start gap-8">
        <SectionLinks
          side
          label="Sommaire de la fiche"
          sections={sections}
          active={active}
          link={link}
          goTo={goTo}
        />
        <div className="@container/page flex min-w-0 flex-1 flex-col gap-10 @2xl:gap-14">
          {sections.map(({ id, label: name, title = name, content, deferred }, index) => (
            <section
              key={id}
              id={sectionId(id)}
              aria-labelledby={`${sectionId(id)}-titre`}
              className="flex min-w-0 scroll-mt-16 flex-col gap-4"
            >
              {/* La première partie suit sa barre de raccourcis, qui la nomme déjà. */}
              <h2
                id={`${sectionId(id)}-titre`}
                className={index === 0 ? "sr-only" : "text-2xl leading-tight display @2xl:text-3xl"}
              >
                {title}
              </h2>
              <SubSections>
                {deferred ? (
                  <Deferred force={complete} className="min-h-96">
                    {content}
                  </Deferred>
                ) : (
                  content
                )}
              </SubSections>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function SectionLinks<Id extends string>({
  side = false,
  label,
  sections,
  active,
  link,
  goTo,
}: {
  side?: boolean;
  label: string;
  sections: PageSection<Id>[];
  active: Id;
  link: (id: Id) => ReactElement;
  goTo: (id: Id) => void;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const bar = useRef<HTMLElement>(null);
  const previous = useRef(active);

  // Sur mobile, le raccourci de la partie lue peut être hors de la barre : elle le ramène.
  useEffect(() => {
    const nav = bar.current;
    if (!nav || side) return;
    const center = (smooth: boolean) => {
      const current = nav.querySelector<HTMLElement>("[data-current]");
      if (!current) return;
      nav.scrollTo?.({
        left: current.offsetLeft - nav.clientWidth / 2 + current.offsetWidth / 2,
        behavior: smooth && !reduce ? "smooth" : "instant",
      });
    };
    center(previous.current !== active);
    previous.current = active;
    let width = nav.clientWidth;
    const resize = new ResizeObserver(() => {
      if (width === nav.clientWidth) return;
      width = nav.clientWidth;
      center(false);
    });
    resize.observe(nav);
    return () => resize.disconnect();
  }, [active, side, reduce]);

  return (
    <motion.nav
      layoutRoot
      layoutScroll
      ref={bar}
      aria-label={label}
      className={
        side
          ? "sticky top-20 order-last hidden w-40 shrink-0 flex-col border-l pl-2 @min-[60rem]/page:flex"
          : "relative no-scrollbar flex min-w-0 gap-1 overflow-x-auto"
      }
    >
      {sections.map((section) => {
        const current = section.id === active;
        return (
          <Button
            key={section.id}
            variant="ghost"
            className={side ? "relative justify-start" : "relative mb-2"}
            size="sm"
            nativeButton={false}
            aria-current={current ? "location" : undefined}
            data-current={current || undefined}
            data-sound="select"
            onClick={() => goTo(section.id)}
            render={link(section.id)}
          >
            <span
              className={
                side
                  ? "text-muted-foreground transition-colors group-hover/button:text-foreground group-data-current/button:font-semibold group-data-current/button:text-foreground"
                  : undefined
              }
            >
              {section.label}
            </span>
            {current && (
              <motion.span
                aria-hidden="true"
                layoutId={reduce ? undefined : id}
                transition={SPRING_LAYOUT}
                className={
                  side
                    ? "absolute inset-y-1 -left-2.5 w-0.5 rounded-full bg-foreground"
                    : "absolute inset-x-1 -bottom-2 h-0.5 bg-foreground"
                }
              />
            )}
          </Button>
        );
      })}
    </motion.nav>
  );
}
