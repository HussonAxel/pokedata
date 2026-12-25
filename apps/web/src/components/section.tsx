import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@pokedata/ui/components/card";
import { cn } from "@pokedata/ui/lib/utils";
import { createContext, use, useId, type ComponentProps, type ReactNode } from "react";

/** Niveau des titres d'encart : 2 sur une page simple, 3 dans une partie de fiche déjà titrée. */
const SectionLevelContext = createContext<2 | 3>(2);

/** Encarts placés sous un titre de partie : leur propre titre descend d'un niveau. */
export function SubSections({ children }: { children: ReactNode }) {
  return <SectionLevelContext value={3}>{children}</SectionLevelContext>;
}

/** Identifiant du titre, pour que la région soit nommée par lui (`aria-labelledby`). */
const SectionContext = createContext<string | null>(null);

function useSectionTitleId() {
  const titleId = use(SectionContext);
  if (!titleId) throw new Error("Les sous-composants de Section s'utilisent dans une <Section>.");
  return titleId;
}

/**
 * Bloc de contenu d'une page : un panneau blanc nommé par son titre.
 *
 * ```tsx
 * <Section id="talents">
 *   <SectionHeader>
 *     <SectionTitle>Talents</SectionTitle>
 *     <SectionDescription>…</SectionDescription>
 *   </SectionHeader>
 *   <SectionContent>…</SectionContent>
 * </Section>
 * ```
 */
export function Section({ id, className, children, ...props }: ComponentProps<"section">) {
  const generatedId = useId();
  const titleId = `${id ?? generatedId}-title`;

  return (
    <SectionContext value={titleId}>
      <section id={id} aria-labelledby={titleId} className={cn("min-w-0", className)} {...props}>
        <Card className="min-w-0">{children}</Card>
      </section>
    </SectionContext>
  );
}

/** Encart sans titre à lui : le seul d'une partie, que le titre de la partie nomme déjà. */
export function SectionPanel(props: ComponentProps<typeof Card>) {
  return <Card {...props} />;
}

export function SectionHeader(props: ComponentProps<typeof CardHeader>) {
  return <CardHeader {...props} />;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const id = useSectionTitleId();
  return (
    <CardTitle>
      {use(SectionLevelContext) === 2 ? (
        <h2 id={id}>{children}</h2>
      ) : (
        <h3 id={id} className="text-lg/snug">
          {children}
        </h3>
      )}
    </CardTitle>
  );
}

export function SectionDescription(props: ComponentProps<typeof CardDescription>) {
  return <CardDescription {...props} />;
}

export function SectionAction(props: ComponentProps<typeof CardAction>) {
  return <CardAction {...props} />;
}

export function SectionContent({ className, ...props }: ComponentProps<typeof CardContent>) {
  return <CardContent className={cn("min-w-0", className)} {...props} />;
}

/** Message d'une section sans données. */
export function SectionEmpty({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-muted-foreground", className)} {...props} />;
}
