import { ApiWrapper } from "../apiWrapper";
import { type CommandApi } from "../commandApis/commandApi";
import { CommandApiProxyWM } from "../commandApis/commandApiProxyWM";
import { type IMeta, type IPhaseDefinition, ISolution, type IStimuli, Meta } from "../nswagclient";
import { type Cmd, CommandSequenceExecuter } from "../presentationCommands";
import { SignalX1, SignalX1Public } from "../signals";
import { type GameController, GameControllerBase, GameControllerUtils, GameSignalsBase, Phase, type GameSignalsPublic, type Item } from "./gameController";

export interface WMController extends GameController {
    click(id: string): void;
    itemLayout(): ItemLayoutFunctions;
    // get currentPhase(): Phase;
    get currentStimulus(): IStimuli | undefined;
}

export interface ItemLayoutFunctions {
    location(pt: { x: number, y: number}, time: number): {x: number, y: number };
    size(pt: { x: number, y: number}, time: number): number;
}

export type AddItemArgs = { items: Item[] };

export interface GameSignalsPublicWM extends GameSignalsPublic {
    // get phaseChange(): SignalX1Public<PhaseChangeArg>;
    get addItems(): SignalX1Public<AddItemArgs>;
}
class GameSignalsWM extends GameSignalsBase implements GameSignalsPublicWM {
    // _phaseChange = new SignalX1<PhaseChangeArg>();
    // get phaseChange() { return this._phaseChange.consumer; };

    _addItems = new SignalX1<AddItemArgs>();
    public get addItems() { return this._addItems.consumer; }
}

export class WMGridController extends GameControllerBase implements WMController {
    protected proxyApi: CommandApi;
    constructor(protected api: ApiWrapper) {
        super();
        this.proxyApi = new CommandApiProxyWM(api);
    }
    protected _signals = new GameSignalsWM();
    get signals(): GameSignalsPublicWM { return this._signals; }

    protected size: {x: number, y: number, z: number} = { x: 4, y: 4, z: 1 };
    protected meta: IMeta = new Meta();

    private _currentStimulus?: IStimuli;
    get currentStimulus() { return this._currentStimulus; }

    async init(enterPhaseOverride?: { phaseDefinition: IPhaseDefinition, meta: IMeta}) {
        // console.log("init");
        this.signals.promptUser.add(() => this.setCurrentPhase(Phase.response));

        //enterPhaseOverride || 
        const tmp = await this.api.enterPhase();
        if (tmp || enterPhaseOverride) {
            //const { enterPhaseResult: enterPhaseResult, meta: meta }
            const phaseDefinition = enterPhaseOverride?.phaseDefinition || tmp?.enterPhaseResult;
            if (phaseDefinition) {
                const size = phaseDefinition.settings?.size;
                if (size) this.size = size;
                else console.warn("no size specified");

                const meta = enterPhaseOverride?.meta || tmp?.meta;
                if (meta)
                    this.meta = meta;
            }
        }

        const p = this._signals._addItems.dispatch({ items: this.createItems() });
        if (p) await p;
        
        GameControllerUtils.updateLevelAndProgress(this._signals, this.meta);
    }

    async start() {
        await this.setCurrentPhase(Phase.fetchStimulus);
        this.clickedIds = [];
        const stim = await this.proxyApi.getStimulus();
        // console.log("stim", stim);
        await this.prepareStartSequence(stim?.stim, stim?.commands);

        return true;
    }

    async startStimuli(stim: IStimuli, sol?: ISolution) {
        const cmds = this.proxyApi.setStimuli(stim, sol);
        // console.log("startStimuli", cmds);
        await this.prepareStartSequence(stim, cmds);
    }

    private async prepareStartSequence(stim?: IStimuli, commands?: Cmd[]) {
        await this.setCurrentPhase(Phase.preStimulus);
        if (!stim || !commands) {
            this._signals._completed.dispatch({ });
            await this.setCurrentPhase(Phase.end);
            return false;
        }
        this._currentStimulus = stim;
        await this.setCurrentPhase(Phase.stimulus);
        // console.log("stimss", stim.stim, commands);
        await this.executeCommandSequence(commands);
    }

    protected async executeCommandSequence(cmds: Cmd[]) {
        const executer = new CommandSequenceExecuter(this._signals);
        // console.log("executeCommandSequence", cmds)
        await executer.executeSequence(cmds);
    }

    protected createItems() {
        return Array.from(Array(this.size.x))
            .map((_, x) => Array.from(Array(this.size.y))
                .map((_, y) => (<Item>{ x, y, id: `${x + y * this.size.x}`, text: "", type: "circle" })))
        .flat();
    }

    itemLayout(): ItemLayoutFunctions {
        const fact = 100;
        return {
            location: (pt: { x: number, y: number}, time: number = 0) => {
                return {
                    x: fact * (0.5 + pt.x) / (this.size.x + 1),
                    y: fact * (0.5 + pt.y) / (this.size.x + 1),
                }
            },
            size: (pt: { x: number, y: number}, time: number = 0) => {
                return 0.5 * fact / (this.size.x + 2);
            }
        }
    }

    private clickedIds: string[] = [];
    click(id: string) {
        this.clickedIds.push(id);

        // ServiceProvider.instance.audio.play("/src/static/memory_1.mp3", { pitch: 1 + (this.clickedIds.length - 1) / 5 });
        this._signals._enable.dispatch({ value: false});
        // console.log("click", id);
        for (let item of this.createItems())
            this._signals._hilite.dispatch({ id: item.id.toString(), on: false})

        this.proxyApi.postResponse(id).then(result => {
            // console.log("post response", result);
            if (result.result.analysis?.isFinished) {
                this.meta = result.result.meta;
                GameControllerUtils.updateLevelAndProgress(this._signals, this.meta);
            }

            this.executeCommandSequence(result.commands || []).then(() => {
                this._signals._responseAnalyzed.dispatch({ 
                    correct: result.result.analysis?.isCorrect == true,
                    finished: result.result.analysis?.isFinished == true });

                if (result.result.analysis?.isFinished) {
                    this._signals._phaseChange.dispatch({ phase: Phase.end });
                    // this.start();
                } else {
                    this._signals._enable.dispatch({ value: true})
                }
            });
        });
    }
}

export class WMCircleController extends WMGridController {
    itemLayout(): ItemLayoutFunctions {
        const fact = 100;
        return {
            location: (pt: { x: number, y: number}, time: number = 0) => {
                let margin = 20;
                let fact2 = fact - margin;
                
                const rpm = 1.0;
                const rotationSpeedFract = 1.0 / rpm * 60000;
                const v = (pt.x / (this.size.x + 0)) * Math.PI * 2 + 2 * Math.PI * ((time % rotationSpeedFract) / rotationSpeedFract);
                const f = (value: number, sf: (val: number) => number) => (sf(value) + 1) / 2 * fact2 + margin/2;
                
                return { x: f(v, Math.sin), y: f(v, Math.cos) };
            },
            size: (pt: { x: number, y: number}, time: number = 0) => {
                return Math.PI / 4 * fact / (this.size.x + 2);
            }
        }
    }
}

export class WMNumbersController extends WMGridController {
    protected createItems() {
        const items = super.createItems();
        for (let item of items) {
            item.text = `${parseFloat(item.id) + 1}`;
            item.type = "number"
        }
        return items;
    }
}

export class WMMovingController extends WMGridController {
}
