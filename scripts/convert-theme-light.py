#!/usr/bin/env python3
"""
Migração ÚNICA (ADR-004): converte, no lugar, as cores das folhas de estilo do
tema escuro para a identidade neumórfica clara (#ECECEC). Executada uma vez na
evolução 2.2; mantida no repositório como registro reprodutível da migração.
Rodar de novo sobre arquivos já convertidos NÃO é idempotente.

Regras (por declaração; o contexto decide o mapeamento):
- neutros escuros  -> superfície clara (mesmo tom, separação por sombra)
- neutros claros   -> texto escuro
- neutros médios   -> texto secundário com contraste >= 4.5:1 sobre #ECECEC
- ciano de destaque -> azul funcional #1D4ED8 (e variantes)
- cores de estado  -> mesma matiz, escurecidas para contraste em fundo claro
- sombras: preto vira sombra suave; branco vira realce forte (neumorfismo);
  cores saturadas em sombra perdem 75% da opacidade (sem glow, UX-12)
- text-shadow colorido é removido (glow)

Uso: python3 scripts/convert-theme-light.py <arquivos.css...>
"""
import colorsys
import re
import sys
from pathlib import Path

ACCENT = {  # ciano antigo -> azul funcional (texto/realce em fundo claro)
    "22d0e2": "1d4ed8", "35dff0": "2563eb", "16b8cc": "1e40af", "27d0dd": "1d4ed8",
    "8deef8": "1e40af", "8ef3fb": "1e40af", "00d2ff": "1d4ed8", "33dcff": "2563eb",
    "04262b": "ffffff",  # texto sobre o destaque: branco sobre azul (6.7:1)
}
INK = (15, 23, 42)  # tinta para linhas e véus em fundo claro

SHADOW_PROPS = re.compile(r"shadow|^--.*(shadow|nm-|glow|elev)", re.I)
COLOR_PROPS = re.compile(
    r"^(--.*|color|background(-color|-image)?|border(-(top|right|bottom|left))?(-color)?|"
    r"box-shadow|text-shadow|outline(-color)?|fill|stroke|caret-color|accent-color|"
    r"text-decoration-color|column-rule-color|scrollbar-color|filter|stop-color)$",
    re.I,
)


def hls(r, g, b):
    return colorsys.rgb_to_hls(r / 255, g / 255, b / 255)


def rgb(h, l, s):
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s)))
    return round(r * 255), round(g * 255), round(b * 255)


def neutral(r, g, b):
    h, l, s = hls(r, g, b)
    return (max(r, g, b) - min(r, g, b)) <= 48 or l < 0.12 or l > 0.93


def map_color(r, g, b, a, shadow):
    """Devolve (r, g, b, a) no tema claro."""
    h, l, s = hls(r, g, b)
    if shadow:
        if neutral(r, g, b):
            if l < 0.5:  # sombra escura
                return (*INK, round(min(0.16, a * 0.28), 3))
            return (255, 255, 255, round(min(0.92, max(0.6, a * 10)), 3))  # realce
        nr, ng, nb = rgb(h, min(l, 0.5), s)
        return (nr, ng, nb, round(a * 0.25, 3))
    if neutral(r, g, b):
        if l < 0.30:
            if a < 0.6:  # véu escuro translúcido: vira tinta suave
                return (*INK, round(a * 0.4, 3))
            return (*rgb(220 / 360, 0.935 - min(l, 0.3) * 0.12, 0.06), a)  # superfície
        if l > 0.55:
            if a < 1:  # vidro/linha clara translúcida em fundo escuro -> tinta escura
                return (*INK, round(min(0.5, a * 0.9), 3))
            return (*rgb(222 / 360, 0.13 + (0.97 - l) * 0.62, 0.2), a)  # texto
        return (*rgb(222 / 360, 0.36, 0.1), a)  # texto secundário (~6.4:1)
    # saturadas: estado e acentos mantêm a matiz, escurecidas
    if 0.47 <= h <= 0.56:  # família ciano
        nr, ng, nb = (29, 78, 216)
        return (nr, ng, nb, a)
    target = 0.5 if a < 1 else 0.38
    return (*rgb(h, min(l, target), min(1, s * 0.95)), a)


HEX = re.compile(r"#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
FN = re.compile(r"rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)")


def fmt(r, g, b, a):
    if a >= 1:
        return "#%02x%02x%02x" % (r, g, b)
    return "rgba(%d, %d, %d, %s)" % (r, g, b, ("%.3f" % a).rstrip("0").rstrip("."))


def convert_value(prop, value):
    shadow = bool(SHADOW_PROPS.search(prop)) or (prop.startswith("--") and re.search(r"-?\d+px\s+-?\d+px\s+\d+px", value))
    if prop.lower() == "text-shadow":
        return "none"

    def hx(m):
        raw = m.group(1).lower()
        if len(raw) == 3:
            raw = "".join(c * 2 for c in raw)
        a = int(raw[6:8], 16) / 255 if len(raw) == 8 else 1
        raw6 = raw[:6]
        if raw6 in ACCENT and not shadow:
            return "#" + ACCENT[raw6] if a >= 1 else fmt(*bytes.fromhex(ACCENT[raw6]), a)
        r, g, b = bytes.fromhex(raw6)
        return fmt(*map_color(r, g, b, a, shadow))

    def fn(m):
        r, g, b = (int(float(m.group(i))) for i in (1, 2, 3))
        a = m.group(4)
        a = 1 if a is None else (float(a[:-1]) / 100 if a.endswith("%") else float(a))
        return fmt(*map_color(r, g, b, a, shadow))

    return FN.sub(fn, HEX.sub(hx, value))


DECL = re.compile(r"(?P<prop>--[\w-]+|[a-zA-Z-]+)(?P<sep>\s*:\s*)(?P<val>[^;{}]+)(?=[;}])")


def convert(text):
    out, pos = [], 0
    for m in DECL.finditer(text):
        prop = m.group("prop")
        if not COLOR_PROPS.match(prop):
            continue
        # ignora seletores do tipo a:hover { ... } (o "valor" não termina em ; ou })
        new = convert_value(prop, m.group("val"))
        if new != m.group("val"):
            out.append(text[pos : m.start("val")])
            out.append(new)
            pos = m.end("val")
    out.append(text[pos:])
    return "".join(out)


if __name__ == "__main__":
    for f in sys.argv[1:]:
        p = Path(f)
        before = p.read_text(encoding="utf-8")
        after = convert(before)
        p.write_text(after, encoding="utf-8")
        print(f"{f}: {sum(1 for a, b in zip(before.splitlines(), after.splitlines()) if a != b)} linhas alteradas")
