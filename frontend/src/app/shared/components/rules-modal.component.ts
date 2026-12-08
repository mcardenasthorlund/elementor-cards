import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-rules-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6" (click)="close.emit()">
        <div
          class="fade-in max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-2xl sm:p-7"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300">Reglamento rápido</p>
              <h2 class="text-2xl font-black text-white">Cómo jugar</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              (click)="close.emit()"
            >
              Cerrar
            </button>
          </div>

          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Objetivo</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Deja al rival a 0 de vida. Cada jugador empieza con 10 puntos de vida y pierde 1 cada vez
                que una de sus cartas es eliminada.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Mazo y mesa</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Cada jugador recibe 20 cartas aleatorias: 3 en mesa y 17 en el mazo. Cuando una carta
                muere, vuelve curada al mazo y entra un reemplazo inmediato. El reemplazo conserva el
                daño retenido que ya tuviera de un cambio anterior.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Iniciativa</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Al revelar se suman las Valoraciones. Empieza quien tenga la suma más baja. Empate: d6
                par para el Jugador 1, impar para el Jugador 2.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Turno</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                En tu turno puedes cambiar 1-3 cartas de tu mesa, o atacar con una carta lista. Después
                el turno pasa al rival.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Tiempo</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Tienes 30 segundos por turno. El reloj se detiene al tirar el dado de ataque y no
                vuelve hasta el turno del rival. Si se agota antes, pierdes el turno. Cuando ambos
                están a 5 o menos de vida, el límite baja a 15 segundos y aparecen ondas de sonido
                en los bordes.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Cambio y penalización</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                La carta que sale conserva su daño en el mazo y penaliza a la que entra con esa misma
                vida perdida. Si la entrante queda a 0, se destruye, pierdes 1 vida y entra otra sin
                penalización. Los cambios se emparejan en orden de selección.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Ataque y contraataque</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Elegí una carta atacante, después una rival y confirmá el ataque. La carta atacante tira
                un d6 y aplica su tabla de daño. Queda agotada durante el turno del rival y durante tu
                siguiente turno; se reactiva en tu turno posterior. Si el defensor sobrevive, contraataca
                con 4, 5 o 6.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Habilidades y CD</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Cada carta tiene una pasiva. Algunas además tienen una activa con CD 3 o CD 4: las de
                soporte se usan en tu turno (una por turno) y las defensivas se ofrecen al ser
                atacada.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Carta especial</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Hay un 1 % de probabilidad por mazo de que aparezca el Prisma Arcoíris: 11 de vida y
                ATQ 10. No está garantizado.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Fusión</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Con dos cartas del mismo elemento puedes fusionarlas: Fuego crea Magma, Gravedad
                crea Galaxia, Hielo crea Permafrost, Viento crea Tornado, Rayo crea Tormenta, Agua
                crea Tsunami, Oscuridad crea La Muerte, Luz crea Arcángel y Tierra crea Isla. La
                fusión tiene 11 de vida, ATQ alto, pasiva heredada y ataque dividido. Consume las
                dos cartas, roba una nueva y termina el turno. Al atacar puedes elegir un objetivo o
                dos; con dos, un solo d6 reparte el daño y no hay contraataque. Magma reparte 100 % y
                50 % al azar. Galaxia recibe 50 % menos de daño de ataques, pero los contraataques
                que recibe hacen 50 % más y su dado favorece los valores altos. La Muerte drena 1 de
                VID a cada carta rival que ataque mientras siga viva. Arcángel tiene Castigo Divino
                (CD 4): quita el próximo turno al rival y aún puede atacar; hace 50 % más de daño a
                La Muerte, y si La Muerte le contraataca con éxito su aura hace 2 de daño. Permafrost
                congela una carta rival durante su próximo turno. Tornado refleja el daño recibido al
                atacante. Tormenta encadena 100 % / 75 % / 50 % a tres cartas. Tsunami cura 3 de VID
                a todo el equipo y gasta el turno. Isla puede usar Colapso una vez: golpea al 100 % a
                todo el rival, se sacrifica sin quitarte vida y deja una sustituta al 50 % de VID.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Daño y dados</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                El ATQ base de cada carta es aleatorio entre 2 y 7. El daño según el d6 es: 1 → 50 %,
                2 → 60 %, 3 → 75 %, 4 → 90 %, 5 → 100 % y 6 → 100 % + 1. El CA es la mitad del ATQ
                redondeada hacia arriba.
              </p>
            </div>
          </div>

          <div class="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <h3 class="text-sm font-bold text-white">Recordatorio</h3>
            <p class="mt-1 text-xs leading-relaxed text-slate-400">
              La partida termina cuando un jugador llega a 0 de vida. Si ambos caen en el mismo golpe,
              es empate. En online, la revancha se activa cuando votan los dos jugadores.
            </p>
          </div>
        </div>
      </div>
    }
  `,
})
export class RulesModalComponent {
  readonly open = input(false);
  readonly close = output<void>();
}
