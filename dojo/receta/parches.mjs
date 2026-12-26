/* Cambios que el Dojo le hace al motor de Karabast al armarlo, para que la IA pueda probar una jugada y volver atrás en un instante.
   No cambian ninguna regla del juego: agregan un diario de lo que se modifica mientras se piensa, y hacen que las mismas decisiones den siempre la misma mesa. Si un pedazo ya no está igual, el armado se corta. */
const U = 'core/GameObjectUtils.ts', G = 'core/Game.ts';
export const PARCHES = {
  [U]: [
    /* el diario: cómo estaba cada cosa antes de tocarla por primera vez */
    [`const stateClassesStr: Record<string, string> = {};`, `const stateClassesStr: Record<string, string> = {};
export const diario: { m: Map<any, any> | null } = { m: null };
const copiaDe = (v: any) => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.slice() : v instanceof Map ? new Map(v) : v instanceof Set ? new Set(v) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? x.slice() : x])));
export function apuntar(go: any, hondo = false) { const m = diario.m; if (m === null || m.has(go)) { return; } let s: any; if (hondo) { s = structuredClone(go.state); } else { s = {}; for (const k in go.state) { s[k] = copiaDe(go.state[k]); } } m.set(go, s); }`],
    [`            set(this: T, newValue: TValue) {
                this.state[name] = newValue;
            },`, `            set(this: T, newValue: TValue) {
                if (diario.m !== null && this.state[name] !== newValue) { apuntar(this); }
                this.state[name] = newValue;
            },`, 2],
    /* un valor que no es primitivo se puede cambiar por dentro sin pasar por el set: alcanza con que lo pidan */
    [`        // No need to use the backing fields, read and write directly to state.
        return {
            get(this: T) {
                return this.state[name];
            },`, `        // No need to use the backing fields, read and write directly to state.
        return {
            get(this: T) {
                const v = this.state[name];
                if (diario.m !== null && v !== null && typeof v === 'object' && name !== 'useCount') { apuntar(this); }
                return v;
            },`, 2],
    [`                set(this: T, newValue: TValue[]) {
                    this.state[name] = createIdArray(newValue);`, `                set(this: T, newValue: TValue[]) {
                    apuntar(this);
                    this.state[name] = createIdArray(newValue);`],
    [`            set(this: T, newValue: TValue[]) {
                this.state[name] = createIdArray(newValue);`, `            set(this: T, newValue: TValue[]) {
                apuntar(this);
                this.state[name] = createIdArray(newValue);`],
    [`                this.state[name] = createIdMap(newValue);`, `                apuntar(this);
                this.state[name] = createIdMap(newValue);`],
    [`                this.state[name] = createIdSet(newValue);`, `                apuntar(this);
                this.state[name] = createIdSet(newValue);`],
    [`                this.state[name] = createIdRecord(newValue);`, `                apuntar(this);
                this.state[name] = createIdRecord(newValue);`],
    [`                this.state[name] = newValue?.getObjectId();`, `                apuntar(this);
                this.state[name] = newValue?.getObjectId();`],
    [`        set(target, prop, newValue, receiver) {
            const result`, `        set(target, prop, newValue, receiver) {
            apuntar(go);
            const result`],
    [`        deleteProperty(target, prop: string) {`, `        deleteProperty(target, prop: string) {
            apuntar(go);`],
    [`        if (this.#init) {
            // @ts-expect-error Overriding state accessibility`, `        if (this.#init) {
            apuntar(this.#go);
            // @ts-expect-error Overriding state accessibility`, 2],
    [`    public override delete(key: string): boolean {`, `    public override delete(key: string): boolean {
        apuntar(this.#go);`],
    [`    public override delete(value: TValue): boolean {`, `    public override delete(value: TValue): boolean {
        apuntar(this.#go);`],
    [`    public override clear(): void {`, `    public override clear(): void {
        apuntar(this.#go);`, 2],
    [`    public override push(...items: TValue[]): number {`, `    public override push(...items: TValue[]): number {
        apuntar(this.#go);`],
    [`    public override unshift(...items: TValue[]): number {`, `    public override unshift(...items: TValue[]): number {
        apuntar(this.#go);`],
    [`    public override pop(): TValue {`, `    public override pop(): TValue {
        apuntar(this.#go);`],
    [`    public override shift(): TValue {`, `    public override shift(): TValue {
        apuntar(this.#go);`],
    [`    public override reverse(): TValue[] {`, `    public override reverse(): TValue[] {
        apuntar(this.#go);`],
    [`            throw new Error('UndoArray.splice only supports up to two arguments.');
        }
`, `            throw new Error('UndoArray.splice only supports up to two arguments.');
        }
        apuntar(this.#go);
`]
  ],
  /* los contadores de uso se leen todo el tiempo y se cambian poco: se anotan solo al cambiar */
  'core/ability/AbilityLimit.ts': [
    [`import `, `import { apuntar } from '../GameObjectUtils';
import `, 'primero'],
    [`this.useCount.set(`, `apuntar(this), this.useCount.set(`, 3],
    [`this.useCount.clear();`, `apuntar(this); this.useCount.clear();`, 3]
  ],
  'core/stateWatcher/StateWatcher.ts': [
    [`import { CopyMode, type GameObjectId, registerStateBase } from '../GameObjectUtils';`, `import { CopyMode, type GameObjectId, registerStateBase, apuntar } from '../GameObjectUtils';`],
    [`                const currentStateValue = this.state.entries;`, `                apuntar(this, true);
                const currentStateValue = this.state.entries;`]
  ],
  /* quién ataca a quién no es parte del estado que se guarda: se anota igual, para que al volver quede vacío */
  'core/card/propertyMixins/Damage.ts': [
    [`import `, `import { apuntar } from '../../GameObjectUtils';
import `, 'primero'],
    [`            this._activeAttack = attack;`, `            apuntar(this);
            this._activeAttack = attack;`]
  ],
  /* al volver atrás, una ficha creada mientras se probaba deja de existir, y la próxima se llama igual: la referencia guardada tiene que ser la de esta, no la de aquella */
  'core/lki/LkiRegistry.ts': [
    [`        if (existing) {
            return existing;`, `        if (existing && existing.getCardForEngine() === card) {
            return existing;`]
  ],
  'core/snapshot/GameStateManager.ts': [
    [`import type { GameObjectId } from '../GameObjectUtils';`, `import type { GameObjectId } from '../GameObjectUtils';
import { diario } from '../GameObjectUtils';`],
    [`    private afterTakeSnapshot() {`, `    /* Dojo: desde acá se anota todo lo que cambia. Solo se puede marcar al empezar una acción, igual que al guardar la mesa */
    public marcar() {
        this.removeUnusedGameObjects();
        const previo = diario.m;
        diario.m = new Map();
        return { previo, m: diario.m, n: this.allGameObjects.length, id: this._lastGameObjectId, cartas: this.cartasHechas, juego: structuredClone(this.#game.state), azar: this.#game.randomGenerator.rngState };
    }

    /* vuelve a la marca. La marca sigue sirviendo para la próxima vuelta */
    public volver(marca: any) {
        const m = marca.m, cambios: any[] = [];
        diario.m = null;
        this.#game.state = structuredClone(marca.juego);
        for (let i = this.allGameObjects.length - 1; i >= marca.n; i--) {
            const go = this.allGameObjects[i];
            this.gameObjectMapping.delete(go.uuid);
            go.cleanupOnRemove(go.getStateUnsafe());
        }
        this.allGameObjects.length = marca.n;
        for (const [go, s] of m) {
            if (this.gameObjectMapping.get(go.uuid) !== go) {
                continue;
            }
            const viejo = go.getStateUnsafe();
            go.setState(s);
            cambios.push([go, viejo]);
        }
        this._lastGameObjectId = marca.id;
        this.cartasHechas = marca.cartas;
        this.#game.randomGenerator.restore(marca.azar);
        this.#game.lkiRegistry.clearForRollback();
        this.sinRastro(() => cambios.forEach(([go, viejo]) => go !== this.#game.ongoingEffectEngine && go.afterSetAllState(viejo)));
        this.#game.ongoingEffectEngine.effectsChangedSinceLastCheck = false;
        marca.m = new Map();
        diario.m = marca.m;
    }

    /* mirar qué se puede jugar crea objetos de un solo uso: se descartan ahí mismo, así la numeración no depende de cuántas veces se miró */
    public sinRastro<T>(f: () => T): T {
        const n = this.allGameObjects.length, id = this._lastGameObjectId, r = f();
        for (let i = n; i < this.allGameObjects.length; i++) {
            if (this.allGameObjects[i].hasRef) {
                return r;
            }
        }
        for (let i = n; i < this.allGameObjects.length; i++) {
            this.gameObjectMapping.delete(this.allGameObjects[i].uuid);
        }
        this.allGameObjects.length = n;
        this._lastGameObjectId = id;
        return r;
    }

    /* una marca adentro de otra: al soltarla se sigue anotando para la de afuera */
    public soltar(marca: any) {
        diario.m = marca.previo;
    }

    /* el diario es uno solo para todas las mesas abiertas: cada una lo toma cuando trabaja y lo deja al terminar */
    private enPausa: Map<any, any> | null = null;

    public tomar() {
        diario.m = this.enPausa;
    }

    public dejar() {
        this.enPausa = diario.m;
        diario.m = null;
    }

    public dejarDeAnotar() {
        diario.m = null;
    }

    private afterTakeSnapshot() {`],
    /* las cartas llevan su propia numeración: así una ficha se llama igual en todas las copias de la mesa, aunque una haya mirado más opciones que otra */
    [`            go.uuid = go.getGameObjectName() + GameObjectIdNumberSeparator + nextId;
            this._lastGameObjectId = nextId;`, `            go.uuid = go.getGameObjectName() + GameObjectIdNumberSeparator + (go.getGameObjectName() === 'Card' ? ++this.cartasHechas : nextId);
            this._lastGameObjectId = nextId;`],
    [`    private _isRollingBack = false;`, `    private cartasHechas = 0;

    private _isRollingBack = false;`]
  ],
  /* cuando los dos jugadores disparan habilidades a la vez, se miran siempre en el mismo orden, sin depender de cuál empezó a escuchar primero */
  'core/gameSteps/abilityWindow/TriggerWindowBase.ts': [
    [`[...this.unresolved];
        this.unresolved = new Map`, `[...this.unresolved].sort((x, y) => (x[0].id < y[0].id ? -1 : 1));
        this.unresolved = new Map`]
  ],
  /* si Kelnacca ya no está en la mesa cuando toca pagar, su fuerza no se puede leer y la partida se cortaba: vale la impresa */
  'cards/09_HMW/units/KelnaccaSolitaryMaster.ts': [
    [`export default class KelnaccaSolitaryMaster`, `const fuerza = (c: any): number => (c.isInPlay() ? c.getPower() : c.getPrintedPower());

export default class KelnaccaSolitaryMaster`],
    [`thenContext.source.getPower()`, `fuerza(thenContext.source)`, 3],
    [`context.source.getPower()`, `fuerza(context.source)`]
  ],
  /* mientras se piensa no hace falta guardar la mesa entera en cada acción */
  'core/snapshot/SnapshotManager.ts': [
    [`        if (this._undoMode === UndoMode.Disabled) {
            // if undo is not enabled`, `        if ((this.#game as any).pensando) {
            return;
        }

        if (this._undoMode === UndoMode.Disabled) {
            // if undo is not enabled`],
    [`    public takeSnapshot(settings: ISnapshotSettings): number {`, `    public takeSnapshot(settings: ISnapshotSettings): number {
        if ((this.#game as any).pensando) {
            return -1;
        }
`],
    [`    public addQuickStartOfActionSnapshot(playerId: string) {`, `    public addQuickStartOfActionSnapshot(playerId: string) {
        if ((this.#game as any).pensando) {
            return;
        }
`]
  ],
  [G]: [
    [`    public addMessage(message: string, ...args: MsgArg[]): void {`, `    /* Dojo: en esta copia de la mesa la IA prueba jugadas. No escribe mensajes ni guarda la mesa entera, y no arma la lista de jugadas hasta que se la piden */
    public pensando = false;

    public marcar() {
        this.pensando = true;
        return (this._snapshotManager as any)._gameStateManager.marcar();
    }

    public volver(marca: any) {
        (this._snapshotManager as any)._gameStateManager.volver(marca);
        this.pipeline.clearSteps();
        this.initializeCurrentlyResolving();
        this.initializePipelineForRound(RollbackRoundEntryPoint.WithinActionPhase);
        this.pipeline.continue(this);
    }

    public soltar(marca: any) {
        (this._snapshotManager as any)._gameStateManager.soltar(marca);
    }

    public tomar() {
        (this._snapshotManager as any)._gameStateManager.tomar();
    }

    public dejar() {
        (this._snapshotManager as any)._gameStateManager.dejar();
    }

    public dejarDePensar() {
        (this._snapshotManager as any)._gameStateManager.dejarDeAnotar();
        this.pensando = false;
    }

    /* salvo cuando la IA quiere contar con palabras la jugada que probó */
    public contando = false;

    public addMessage(message: string, ...args: MsgArg[]): void {
        if (this.pensando && !this.contando) {
            return;
        }
`],
    [`    public addAlert(type: AlertType, message: string, ...args: MsgArg[]): void {`, `    public addAlert(type: AlertType, message: string, ...args: MsgArg[]): void {
        if (this.pensando) {
            return;
        }
`]
  ],
  'core/gameSteps/ActionWindow.ts': [
    /* la lista de jugadas posibles se calcula una sola vez por acción, y mientras se piensa, solo si se la piden */
    [`    private getSelectableCards() {
        let allPossibleCards`, `    private vistas: ReturnType<ActionWindow['calcularJugadas']> | null = null;
    private aLaVista = false;

    public mostrar() {
        if (!this.aLaVista && this.game.getCurrentOpenPrompt() === this) {
            this.aLaVista = true;
            this.setPrompt();
        }
    }

    private getSelectableCards(): ReturnType<ActionWindow['calcularJugadas']> {
        if ((this.game as any).pensando && !this.aLaVista) {
            return { cardsWithLegalActions: [], mustTakeCardAction: false, overrideActionPromptTitle: undefined };
        }
        return this.vistas ??= (this.game as any)._snapshotManager._gameStateManager.sinRastro(() => this.calcularJugadas());
    }

    private calcularJugadas() {
        let allPossibleCards`],
    [`    public override continue() {
        this.checkUpdateSnapshot();`, `    public override continue() {
        this.vistas = null;
        this.aLaVista = false;
        this.checkUpdateSnapshot();`]
  ]
};
/* cambia cada pedazo y se asegura de que estaba, la cantidad de veces que tenía que estar */
export function parchar(donde, texto) {
  for (const [de, a, n = 1] of PARCHES[donde] || []) {
    const veces = texto.split(de).length - 1; if (n === 'primero' ? !veces : veces !== n) throw Error(`El motor cambió: en ${donde} no está como antes «${de.trim().slice(0, 70)}» (${veces} de ${n})`);
    if (n === 'primero') { const i = texto.indexOf(de); texto = texto.slice(0, i) + a + texto.slice(i + de.length); } else texto = texto.split(de).join(a);
  }
  return texto;
}
