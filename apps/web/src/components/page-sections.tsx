import { motion, useReducedMotion } from "motion/react";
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
  const [active, setActive] = useState<Id>(target ?? sections[0]!.id);
  const [stuck, setStuck] = useState(false);
  // Tout est construit au premier saut : une partie ne se place juste que si celles qui la
  // précèdent ont leur vraie hauteur.
  const [complete, setComplete] = useState(target !== undefined && target !== sections[0]?.id);
  const [jump, setJump] = useState<{ id: Id } | null>(complete && target ? { id: target } : null);
  const ids = sections.map((section) => section.id).join(" ");

  const goTo = useCallback((id: Id) => {
    setComplete(true);
    setActive(id);
    setJump({ id });
  }, []);

  useLayoutEffect(() => {
    if (!jump || !root.current) return;
    const container = root.current;
    const align = () =>
      container.querySelector(`#${sectionId(jump.id)}`)?.scrollIntoView({ block: "start" });
    align();

    // Les données d'une partie arrivent parfois après : on la garde en place un court moment.
    const observer = new ResizeObserver(align);
    observer.observe(container);
    const scroller = scrollerOf(container);
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      for (const gesture of USER_GESTURES) scroller?.removeEventListener(gesture, stop);
    };
    const timer = setTimeout(stop, 1500);
    for (const gesture of USER_GESTURES) {
      scroller?.addEventListener(gesture, stop, { passive: true });
    }
    return stop;
  }, [jump]);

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
      if (kept && isPast(container, scroller)) goTo(last.id as Id);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'arrivée sur la fiche
  }, []);

  useEffect(() => {
    const container = root.current;
    const scroller = container && scrollerOf(container);
    if (!container || !scroller) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const top = scroller.getBoundingClientRect().top;
      const passed = ids
        .split(" ")
        .filter(
          (id) =>
            (container.querySelector(`#${sectionId(id)}`)?.getBoundingClientRect().top ??
              Infinity) <=
            top + BAR_HEIGHT,
        );
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      const all = ids.split(" ");
      const current = atEnd && scroller.scrollTop > 0 ? all.at(-1) : passed.at(-1);
      const id = (current ?? all[0]) as Id;
      setActive(id);
      setStuck(isPast(container, scroller));
      lastRead.set(scroller, { id, top: scroller.scrollTop });
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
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
      <div className="flex flex-col gap-10 @2xl:gap-14">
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
  );
}

function SectionLinks<Id extends string>({
  label,
  sections,
  active,
  link,
  goTo,
}: {
  label: string;
  sections: PageSection<Id>[];
  active: Id;
  link: (id: Id) => ReactElement;
  goTo: (id: Id) => void;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const bar = useRef<HTMLElement>(null);

  // Sur mobile, le raccourci de la partie lue peut être hors de la barre : elle le ramène.
  useEffect(() => {
    const nav = bar.current;
    const current = nav?.querySelector<HTMLElement>("[data-current]");
    if (!nav || !current) return;
    nav.scrollTo?.({ left: current.offsetLeft - nav.clientWidth / 2 + current.offsetWidth / 2 });
  }, [active]);

  return (
    <nav
      ref={bar}
      aria-label={label}
      className="relative no-scrollbar flex min-w-0 gap-1 overflow-x-auto"
    >
      {sections.map((section) => {
        const current = section.id === active;
        return (
          <Button
            key={section.id}
            variant="ghost"
            className="relative mb-2"
            size="sm"
            nativeButton={false}
            aria-current={current ? "location" : undefined}
            data-current={current || undefined}
            data-cuelume-select=""
            onClick={() => goTo(section.id)}
            render={link(section.id)}
          >
            {section.label}
            {current && (
              <motion.span
                aria-hidden="true"
                layoutId={reduce ? undefined : id}
                transition={SPRING_LAYOUT}
                className="absolute inset-x-1 -bottom-2 h-0.5 bg-foreground"
              />
            )}
          </Button>
        );
      })}
    </nav>
  );
}
