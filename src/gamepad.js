// Mando con la disposición estándar de la Gamepad API (Xbox, PlayStation y compatibles).
const DEAD = 0.15;

export function axis(value) {
  const size = Math.abs(value);
  return size < DEAD ? 0 : Math.sign(value) * Math.min(1, (size - DEAD) / (1 - DEAD));
}

const stronger = (a, b) => (Math.abs(b) > Math.abs(a) ? b : a);

export function mergeInput(keyboard, pad) {
  if (!pad) return keyboard;
  return {
    throttle: stronger(keyboard.throttle, pad.throttle),
    steer: stronger(keyboard.steer, pad.steer),
    handbrake: keyboard.handbrake || pad.handbrake,
  };
}

// Con el dron los gatillos suben y bajan: RT sube, LT baja, y avanzar o retroceder pasa al stick
// izquierdo (arriba/abajo) o a la cruceta. El teclado trae rise y fall (Espacio o E, Shift o Q).
export function flightInput(keyboard, pad) {
  const out = { throttle: keyboard.throttle, steer: keyboard.steer, handbrake: false, rise: keyboard.rise ?? 0, fall: keyboard.fall ?? 0 };
  if (!pad) return out;
  return {
    throttle: stronger(out.throttle, pad.pitch ?? 0),
    steer: stronger(out.steer, pad.steer),
    handbrake: false,
    rise: Math.max(out.rise, pad.rise ?? 0),
    fall: Math.max(out.fall, pad.fall ?? 0),
  };
}

// Gatillos para acelerar y frenar, stick izquierdo o cruceta para girar,
// A freno de mano, X cambia de vehículo, Y vista interior, B o Start recolocar, RB timbre de la bici,
// pulsar stick derecho hace una foto,
// Select (Back) abre y cierra el mapa con destinos, LB cancela la ruta.
export function createPad({ onCamera, onFirstPerson, onPhoto, onReset, onVehicle, onHorn, onMap, onRoute, onStatus, source = () => navigator.getGamepads?.() ?? [] }) {
  let previous = [];
  let connected = false;
  return {
    read() {
      const pads = [...source()].filter((p) => p && p.connected);
      const pad = pads.find((p) => p.mapping === 'standard') ?? pads[0];
      if (Boolean(pad) !== connected) {
        connected = Boolean(pad);
        previous = [];
        onStatus(connected ? 'Mando conectado · RT acelera, LT frena, A freno, X vehículo, Y primera persona, stick derecho foto, B recoloca, Select mapa, LB ruta · dron: stick o cruceta, RT sube, LT baja' : '');
      }
      if (!pad) return null;
      const down = (i) => Boolean(pad.buttons[i]?.pressed);
      const value = (i) => pad.buttons[i]?.value ?? 0;
      const pressed = (i) => down(i) && !previous[i];
      if (pressed(2)) onVehicle?.();
      if (pressed(5)) onHorn?.();
      if (pressed(8)) onMap?.();
      if (pressed(4)) onRoute?.();
      if (pressed(3)) (onFirstPerson ?? onCamera)?.();
      if (pressed(11)) onPhoto?.();
      if (pressed(1) || pressed(9)) onReset();
      previous = pad.buttons.map((b) => b.pressed);
      const cross = (down(14) ? 1 : 0) - (down(15) ? 1 : 0);
      return {
        throttle: value(7) - value(6),
        steer: stronger(-axis(pad.axes[0] ?? 0), cross),
        handbrake: down(0),
        // Solo los usa el dron.
        pitch: stronger(-axis(pad.axes[1] ?? 0), (down(12) ? 1 : 0) - (down(13) ? 1 : 0)),
        rise: value(7),
        fall: value(6),
      };
    },
  };
}
