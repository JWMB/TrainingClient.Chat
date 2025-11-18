import { ArrayUtils } from "../../logiclib/utils";
import { ApiWrapper } from "../apiWrapper";
import { SignalX1, SignalX1Public } from "../signals";
import { type GameController, GameControllerUtils, GameSignalsBase, type GameSignalsPublic, Phase } from "./gameController";

export type BarType = "COLORS/BARS" | "BARS" | "2COLOR" | "COLORS/BARS/NUMBERS" | "BARS/NUMBERS" | "HIDDENBARIGHT/NUMBERS" | "NUMBERS";

export interface NPalsItemBase {
    barType: BarType,
    maxValue: number,
    value: number;
    chunking?: number;
}
export interface NPalsStimuliItem extends NPalsItemBase {
    problemIndex: number;
    maxTime: number;
    totalItemCount: number;
}

export type AddItemArgs = { alternatives: NPalsItemBase[], stimuli: NPalsStimuliItem }

export interface GameSignalsPublicNPals extends GameSignalsPublic {
    get addItems(): SignalX1Public<AddItemArgs>;
}

export class GameSignalsNPals extends GameSignalsBase implements GameSignalsPublicNPals {
    _addItems = new SignalX1<AddItemArgs>();
    public get addItems() { return this._addItems.consumer; }
}


export class NPalsController implements GameController {
    private _signals = new GameSignalsNPals();
    get signals(): GameSignalsPublicNPals { return this._signals; }

    constructor(protected api: ApiWrapper) {
    }

    async init() {
        const enterPhaseResultEx = await this.api.enterPhase();
        if (enterPhaseResultEx) {
            GameControllerUtils.updateLevelAndProgress(this._signals, enterPhaseResultEx?.meta);
        }
        // console.log("npals init", enterPhaseResultEx);
    }

    private createItems(spec: NPalsStimuliItem) {
        const altData = ArrayUtils.range(0, spec.maxValue).map(o => {
             return <NPalsItemBase>{ value: o, maxValue: spec.maxValue, barType: spec.barType }; 
        });
        return altData;
    }

    click(id: string) {
        this.api.registerResponse(id).then(result => {
            if (result?.analysis?.isFinished) {
                // this.meta = result.result.meta;
                // this.updateLevelAndProgress(this.meta);
            }
            this._signals._responseAnalyzed.dispatch({ correct: result?.analysis?.isCorrect == true, finished: result?.analysis?.isFinished == true });
        });
    }

    static parseProblemString(str?: string) {
        str = str || "1_2COLOR/BARS_5_0";
        // console.log("probStr", str);

        const split = str?.split('/');
        const a = split[0].split('_');
        const b = split[1].split('_');
        return <NPalsStimuliItem>{
            value: parseInt(a[0]),
            barType: a[1] as BarType,
            maxValue: parseInt(b[1]) || 10,
            problemIndex: parseInt(b[2] || "0"),
         };
    }
    
    async start() {
        this._signals._phaseChange.dispatch({ phase: Phase.fetchStimulus });
        const stimSol = await this.api.nextStimuliAndSolution();
        if (!stimSol) {
            this._signals._completed.dispatch({ success: true }); // TODO
            return false;
        }
        const spec = <NPalsStimuliItem><any>stimSol.stimuli;
        // console.log("np spec", spec);
        this._signals._addItems.dispatch({ alternatives: this.createItems(spec), stimuli: spec });

        return true;
    }
}
