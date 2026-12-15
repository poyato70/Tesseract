/**
 * Ajuda sob demanda (diretriz "menos texto permanente"). O texto aparece ao
 * passar o mouse ou ao focar com o teclado, e fica ligado ao alvo por
 * aria-describedby, então leitores de tela continuam recebendo a explicação.
 */
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";

export function Tip({ text, children, side = "bottom" }: { text: ReactNode; children: ReactElement<any>; side?: "bottom" | "top" | "right" }) {
  const id = useId();
  const target = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { "aria-describedby": id }) : children;
  return (
    <span className={`tip tip-${side}`}>
      {target}
      <span role="tooltip" id={id} className="tip-body">
        {text}
      </span>
    </span>
  );
}

/** Ícone de ajuda com explicação; para quando não há um controle para anexar a dica. */
export function HelpTip({ text, label = "Ajuda" }: { text: ReactNode; label?: string }) {
  return (
    <Tip text={text}>
      <button type="button" className="tip-help" aria-label={label}>
        <CircleHelp size={14} aria-hidden="true" />
      </button>
    </Tip>
  );
}
