# Santa Sleigh Rush 🎅

Minijuego navideño en pixel art: ¡Santa va tarde y tienes que repartir los regalos por las chimeneas!

**Jugar:** https://charleswiiflowers.github.io/SantaSleighRush/

![Santa Sleigh Rush](screenshot.png)

## Cómo se juega

| Acción | Teclado | Ratón | Móvil |
| --- | --- | --- | --- |
| Mover el trineo | ↑ ↓ / W S | mover el ratón | deslizar el dedo |
| Soltar regalo | Espacio | clic | tocar |
| Pausa | P / Esc | botón ⏸ | botón ⏸ |
| Sonido | M | botón 🔊 | botón 🔊 |

- Las casas con **ventanas encendidas y flecha dorada** esperan regalo: si se te pasa una, pierdes una vida.
- Cada entrega seguida sube el combo (hasta x5).
- Esquiva pájaros y nubes de tormenta. 🍪 = vida extra, 🍬 = puntos.
- La velocidad sube con el tiempo. El récord se guarda en tu navegador.

## Desarrollo

HTML + CSS + JavaScript sin dependencias ni build: todo se dibuja en un `<canvas>` de 480×270 escalado con píxeles nítidos, y los efectos de sonido se sintetizan con WebAudio.

```bash
python3 -m http.server 8000   # luego abre http://localhost:8000
```

Se despliega solo en GitHub Pages con `.github/workflows/pages.yml` en cada push a `main`.
