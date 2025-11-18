import { Logger } from "../../lib/Logger";
import { ApiWrapper } from "../apiWrapper";
import { SignalX1, SignalX1Public } from "../signals";
import { GameControllerBase, GameControllerUtils, GameSignalsBase, Phase, type GameController, type GameSignalsPublic } from "./gameController";

export type ProblemArgs = { problem: NlStimuli };
export type SolvedPartialArgs = { value: number };

export interface GameSignalsPublicNumberline extends GameSignalsPublic {
    get showProblem(): SignalX1Public<ProblemArgs>;
    get solvedPartial(): SignalX1Public<SolvedPartialArgs>;
}

export class GameSignalsNumberline extends GameSignalsBase implements GameSignalsPublicNumberline {
    _showProblem = new SignalX1<ProblemArgs>();
    get showProblem() { return this._showProblem.consumer; }

    _solvedPartial = new SignalX1<SolvedPartialArgs>();
    get solvedPartial() { return this._solvedPartial.consumer; }
}

export type NumberlineConf = {
    min: number,
    max: number
    stepLength: number,
    firstAlternativeFilled: boolean,
    nlFreq: number,
    nlDec: number,
    nlFrac: number,
    nlFiveMarker: number
};

export type DisplayType = "LONGBAR" | "SHORTBAR" | "VERTICALBAR" | "CIRCLE" | "POLYGON" | "GRID";

export type DisplayConf = {
    decimals: number,
    fraction: number,
    revealAnswer: boolean,
    displayType?: DisplayType
};

export type NlStimuli = {
    stepAlternatives: number[],
    correctValue: number,
    numberLineData: NumberlineConf, //splitProblemString.length > 2 ? splitProblemString[2] as any[] : [0.0,10.0,1.0,false,1.0,0.0,0.0,"5"],
    displayData: DisplayConf, //splitProblemString.length > 3 ? splitProblemString[3] as any[] : [0,0,false,""],
};

export class NumberlineController extends GameControllerBase { //implements GameController {
    protected _signals = new GameSignalsNumberline();
    get signals(): GameSignalsPublicNumberline { return this._signals; }

    constructor(protected api: ApiWrapper) { super(); }

    async init() {
        const enterPhaseResultEx = await this.api.enterPhase();
        if (enterPhaseResultEx) {
            GameControllerUtils.updateLevelAndProgress(this._signals, enterPhaseResultEx?.meta);
        }
    }

    private currentProblem?: NlStimuli;
    async start() {
        this.setCurrentPhase(Phase.fetchStimulus);
        const stimSol = await this.api.nextStimuliAndSolution();
        this.setCurrentPhase(Phase.preStimulus);
        // console.log("stims", stimSol);
        if (!stimSol) {
            this._signals._completed.dispatch({ success: undefined });
            return false;
        }
        this.currentProblem = NumberlineController.extractProblemString(stimSol?.stimuli.problemString || "");
        this._signals._showProblem.dispatch({ problem: this.currentProblem });

        return true;
    }

    async respond(pos: number) {
        if (!this.currentProblem) throw new Error("no prob");

        const result = await this.api.registerResponse([pos]);
        await this._signals._responseAnalyzed.dispatch({ correct: result?.analysis?.isCorrect == true, finished: result?.analysis?.isFinished == true });
        if (result?.meta && result?.analysis?.isFinished == true)
            GameControllerUtils.updateLevelAndProgress(this._signals, result.meta);

        if (result?.analysis?.isFinished != true && result?.analysis?.isCorrect == true) {
            if (this.currentProblem.stepAlternatives.indexOf(pos) >= 0) {
                this._signals._solvedPartial.dispatch({ value: pos });
                // this.numberline.upperHandle.setPosition(pos, true);
            }
        }
    }

    public static extractProblemString(problemString: string) {
        if (!problemString) problemString = `[[8.0],8.0,[0.0,10.0,1.0,false,1.0,0.0,0.0,"5"],[0,0,false,""]]`;
        const splitProblemString = JSON.parse(problemString);
        if (splitProblemString.length < 4) {
            Logger.error("incorrect nl data", problemString);
        }

        const parseNlData = (split: any[]) => {
            return <NumberlineConf> {
                min: parseFloat(split[0]),
                max: parseFloat(split[1]),
                stepLength: parseFloat(split[2]),
                firstAlternativeFilled: !!split[3],
                nlFreq: parseFloat(split[4]),
                nlDec: parseFloat(split[5]),
                nlFrac: parseFloat(split[6]),
                nlFiveMarker: parseFloat(split[7]),
            };
        }
        const parseDisplayData = (split: any) => {
            return <DisplayConf>{
                decimals: parseFloat(split[0]),
                fraction: parseFloat(split[1]),
                revealAnswer: !!split[2],
                displayType: split.length > 2 ? <DisplayType>split[3] : undefined
            };
        }

        const tmp = <NlStimuli>{
            stepAlternatives: splitProblemString[0] as number[],
            correctValue: splitProblemString.length > 1 ? splitProblemString[1] as number : 0,
            numberLineData: parseNlData(splitProblemString.length > 2 ? splitProblemString[2] as any[] : [0.0,10.0,1.0,false,1.0,0.0,0.0,"5"]),
            displayData: parseDisplayData(splitProblemString.length > 3 ? splitProblemString[3] as any[] : [0,0,false,""]),
        };

        try {
            // How come we had such untyped code..? The Decimals property was often incorrectly null, detect and set it here
            // stepLength, decimals
            if (tmp.numberLineData.stepLength > 0 && tmp.numberLineData.stepLength < 1 && tmp.numberLineData.nlDec == null) {
                tmp.numberLineData.nlDec = tmp.numberLineData.stepLength < 0.1 ? 2 : 1;
                if (tmp.displayData.decimals == null) {
                    tmp.displayData.decimals = tmp.numberLineData.nlDec;
                }
            }
        } catch (err) { }

        return tmp;
    }
}