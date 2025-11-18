import { CriterionInfo, type IMeta, ResponseResultExtended } from "../nswagclient";
import { SignalX0, SignalX0Public, SignalX1, SignalX1Public } from "../signals";

export interface GameController {
    init(): Promise<void>;
    start(): Promise<boolean>;

    get signals(): GameSignalsPublic;
}

export abstract class GameControllerBase implements GameController {
    abstract init(): Promise<void>;
    abstract start(): Promise<boolean>;
    get signals(): GameSignalsPublic {
        throw new Error("Method not implemented.");
    }
    protected _signals = new GameSignalsBase();

    private _currentPhase: Phase = Phase.init;
    public get currentPhase() { return this._currentPhase; }
    protected async setCurrentPhase(value: Phase) {
        this._currentPhase = value;
        // console.log("phase", value);
        await this._signals._phaseChange.dispatch({ phase: value });
    }
}

export interface PhaseChangeArg { phase: Phase};
export type HiliteArgs = { id: string, on: boolean };
export type EnableArgs = { value: boolean };
export type ShowTextArgs = { value: string };
export type UpdateLevelArgs = { current: number, top: number };
// export type UpdateProgressArgs = { target: number, fail: number, end: number };
export type UpdateProgressArgs = { criteria: {[key: string]: CriterionInfo } };
export type ResponseAnalyzedArgs = { correct: boolean, finished: boolean, [key:string]: any };
export type CompletedArgs = { success?: boolean };

export type Item = {
    id: string,
    x: number,
    y: number,
    text?: string,
    type: string
};

export enum Phase {
    init = 0,
    fetchStimulus,
    // postFetchStimulus,
    preStimulus,
    stimulus,
    postStimulus,
    response,
    postResponse,
    postFinalResponse,
    end
}

// Separate public and internal signals so consumers can't access e.g. dispatch()
export interface GameSignalsPublic {
    get levelUpdate(): SignalX1Public<UpdateLevelArgs>;
    get progressUpdate(): SignalX1Public<UpdateProgressArgs>;
    get showText(): SignalX1Public<ShowTextArgs>;
    get promptUser(): SignalX0Public;
    get enable(): SignalX1Public<EnableArgs>;
    get responseAnalyzed(): SignalX1Public<ResponseAnalyzedArgs>;
    get completed(): SignalX1Public<CompletedArgs>;

    get hilite(): SignalX1Public<HiliteArgs>;
    get phaseChange(): SignalX1Public<PhaseChangeArg>;
}

export interface GameSignalsInternal {
    _levelUpdate: SignalX1<UpdateLevelArgs>;
    _progressUpdate: SignalX1<UpdateProgressArgs>;
    _showText: SignalX1<ShowTextArgs>;

    _promptUser: SignalX0;
    _enable: SignalX1<EnableArgs>;
    _responseAnalyzed: SignalX1<ResponseAnalyzedArgs>;

    _completed: SignalX1<CompletedArgs>;

    _hilite: SignalX1<HiliteArgs>;

    _phaseChange: SignalX1<PhaseChangeArg>;
}

export class GameSignalsBase implements GameSignalsPublic, GameSignalsInternal {
    _levelUpdate = new SignalX1<UpdateLevelArgs>();
    public get levelUpdate() { return this._levelUpdate.consumer; }

    _progressUpdate = new SignalX1<UpdateProgressArgs>();
    public get progressUpdate() { return this._progressUpdate.consumer; }

    _showText = new SignalX1<ShowTextArgs>();
    public get showText() { return this._showText.consumer; }

    _promptUser = new SignalX0;
    public get promptUser() { return this._promptUser.consumer; }

    _hilite = new SignalX1<HiliteArgs>();
    public get hilite() { return this._hilite.consumer; }

    _enable = new SignalX1<EnableArgs>();
    public get enable() { return this._enable.consumer; }

    _responseAnalyzed = new SignalX1<ResponseAnalyzedArgs>();
    public get responseAnalyzed() { return this._responseAnalyzed.consumer; }

    _completed = new SignalX1<CompletedArgs>();
    public get completed() { return this._completed.consumer; }

    _phaseChange = new SignalX1<PhaseChangeArg>();
    public get phaseChange() { return this._phaseChange.consumer; }
}

export class GameControllerUtils {
    static dispatchOnResult(signals: GameSignalsInternal, result?: ResponseResultExtended) {
        if (!result) return;
        if (result.analysis?.isFinished) {
            //this.meta = result.meta;
            if (result.meta) {
                GameControllerUtils.updateLevelAndProgress(signals, result.meta);
            }
        }
        GameControllerUtils.dispatchResponseAnalyzed(signals, result);
    }

    static dispatchResponseAnalyzed(signals: GameSignalsInternal, result: ResponseResultExtended) {
        signals._responseAnalyzed.dispatch({
            correct: result.analysis?.isCorrect == true,
            finished: result.analysis?.isFinished == true
        });
    }

    static async updateLevelAndProgress(signals: GameSignalsInternal, meta?: IMeta) {
        if (!meta) return;
        // console.log("updateLevelAndProgress meta", meta);
        const crit = meta.endCriteria || {};
        const promises = [
            signals._levelUpdate.dispatch({ current: meta.level.current, top: meta.level.top}),
            signals._progressUpdate.dispatch({ criteria: crit })
        ].filter(o => o != null);
        await Promise.all(promises);
    }
}