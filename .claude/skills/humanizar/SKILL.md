---
name: humanizar
description: >-
  Quita la huella de IA de cualquier texto en español de PICTONIKO (correos,
  posts, propuestas, guiones): guiones largos, muletillas de IA, palabras
  prohibidas de marca.md, caracteres invisibles. Luego lo califica con un panel
  de cinco señales. Úsala cuando Pic diga «humaniza», «suena a IA», «quítale lo
  robótico», y siempre antes de mostrarle a Pic un correo o un post.
---

# humanizar (español, PICTONIKO)

Versión en español de la skill `li-human`. Los dos scripts se ejecutan de verdad. Úsalos, no lo hagas a ojo.
Corre todo con `python -X utf8` (Windows) desde esta carpeta: `.claude/skills/humanizar/`.

```bash
python -X utf8 humanize.py borrador.txt -o limpio.txt --report   # limpia y muestra qué cambió
python -X utf8 detect.py limpio.txt                              # califica, 5 señales
python -X utf8 detect.py borrador.txt limpio.txt                 # compara antes y después
```

Los dos leen `slop.json`, el léxico. Se puede editar: si Pic usa una palabra a propósito, se quita de ahí.

## Qué arregla solo

1. **Caracteres invisibles** (espacios de ancho cero, guiones suaves, etc.). Se borran todos.
2. **Tipografía:** guion largo a coma (la marca no usa guiones largos), comillas curvas a «», puntos suspensivos de un carácter a «...». El punto medio «·» se respeta: es de la marca.
3. **Léxico:** palabras prohibidas de `marca.md` (potenciar, sinergia, disruptivo, revolucionario, sin duda, «en el vertiginoso mundo de»...), muletillas de IA (crucial, innovador, robusto, cabe destacar que...) y frases hechas de correo («espero que este correo te encuentre bien», «no dudes en contactarme»...).

## Qué NO arregla solo (lo marca para reescribir a mano)

«No es solo X, es Y» · «No solo X sino también Y» · «No se trata de X, se trata de Y» · «¿El resultado?» suelto · «¿Te suena?» · tríadas de tres palabras · arranque «Imagina...» · cierres tipo «En resumen» · cebos («¿Qué opinas?») · emojis de cohete o fuego · muros de hashtags.

Esa parte es trabajo tuyo: reescribe cada línea marcada sin cambiar la idea y vuelve a correr `detect.py`.

## Las cinco señales (0 a 100, más alto = más humano)

| Señal | Qué mide | Cómo se ve la máquina |
|---|---|---|
| BURSTINESS | variación del largo de las frases | todas las frases iguales |
| SPECIFICITY | cifras, nombres y datos concretos por 100 palabras | abstracto, sin cifras |
| SLOP DENSITY | palabras del léxico por 100 palabras | vocabulario de plantilla |
| FINGERPRINT | invisibles, guiones largos, comillas curvas | tipografía «perfecta» |
| VOICE | trato directo (tú/usted), primera persona, estructuras de IA | sin persona, con montajes |

Para PASS: nota total de 70 o más y ninguna señal por debajo de 55. En plantillas con muchas variables `[entre corchetes]`, SPECIFICITY sale baja: se mide de nuevo con el correo ya personalizado.

## Dilo con honestidad

Son cinco heurísticas locales; nada se sube a internet. **No** son GPTZero, Originality ni ningún detector comercial, y no garantizan su veredicto. Nunca le digas a Pic que un texto es «indetectable».

## Orden de trabajo

1. `humanize.py borrador.txt -o limpio.txt --report`
2. Reescribe a mano las estructuras marcadas.
3. `detect.py borrador.txt limpio.txt` para ver el antes y el después.
4. Si no es PASS, arregla la señal más débil y repite. Dos rondas es normal. Si van cinco, el borrador está hecho con fórmula: se escribe otro.
5. Muéstrale a Pic el texto limpio y la nota. Nunca la nota sola.

Origen: adaptado de `~/.claude/skills/li-human` (ya instalada, revisada; sin conexiones externas). Cambios: léxico en español y señales de voz para español en `detect.py`.
