import { ApiWrapper } from "../apiWrapper";
import { IResponseAnalysisResult2, IStimuli, type IStimuliAndSolution } from "../nswagclient";
import { SignalX0, SignalX0Public, SignalX1, SignalX1Public } from "../signals";
import { GameControllerUtils, GameSignalsBase, Phase, type GameController, type GameSignalsPublic, type Item } from "./gameController";

export type AddItemsXArgs<T> = { items: T[], mode: Mode };
export type XItem = { text?: string, image?: string, sound?: string, id?: string, type: "question" | "alternative" | "input" };
export type Mode = "SingleChoice" | "MultipleChoice" | "Sort" | "Text" | "Connect";
export type RevealExpectedArgs = { analysis: IResponseAnalysisResult2 };

export interface GameSignalsPublicQnA extends GameSignalsPublic {
    get clear(): SignalX0Public;
    get init(): SignalX0Public;
    get addItemsX(): SignalX1Public<AddItemsXArgs<XItem>>;
    get revealExpected(): SignalX1Public<RevealExpectedArgs>;
}

export class GameSignalsQnA extends GameSignalsBase implements GameSignalsPublicQnA {
    _clear = new SignalX0();
    get clear() { return this._clear.consumer; };

    _init = new SignalX0();
    get init() { return this._init.consumer; };

    _addItemsX = new SignalX1<AddItemsXArgs<XItem>>();
    get addItemsX() { return this._addItemsX.consumer; }

    _revealExpected = new SignalX1<RevealExpectedArgs>();
    get revealExpected() { return this._revealExpected.consumer; }
}

export type QnAAlternative = {
    text?: string;
    image?: string;
    sound?: string;
    id: string;
}

export class QnAController implements GameController {
    private _signals = new GameSignalsQnA();
    get signals(): GameSignalsPublicQnA { return this._signals; }

    constructor(protected api: ApiWrapper) { }

    private _previousDataUrls: string[] = []; 
    get previousDataUrls() { return this._previousDataUrls; }

    async init() {
        const configurables = await this.api.getConfigurables();
        if (configurables && typeof configurables === "object") {
            const c = <any>configurables;
            const urls = c.properties?.Source?.enum as string[];
            if (urls?.length > 0) {
                this._previousDataUrls = urls.filter(o => o.length && o != "*");
                // console.log("this._previousDataUrls", this._previousDataUrls);
            } else {
                console.warn("no urls in configurables", configurables);
            }
        }
        await this.reload();
    }

    async reload(dataUrl?: string ) {
        let config: object | undefined = undefined; 
        if (dataUrl) {
            config = { source: dataUrl };
        }
        const enterPhaseResultEx = await this.api.enterPhase(config);
        if (enterPhaseResultEx) {
        }
        this._signals._init.dispatch();
    }

    async start() {
        this._signals._clear.dispatch();
        // console.log("get next", Date.now());
        this._signals._phaseChange.dispatch({ phase: Phase.fetchStimulus });
        let stimSol = (<any>await this.api.nextStimuli()) as IStimuliAndSolution; //.nextStimuliAndSolution();
        // console.log("stims", stimSol);
        if (!stimSol) {
            this._signals._completed.dispatch({});
            return false;
        }
        if (!stimSol.stimuli) {
            stimSol = <IStimuliAndSolution>{ solution: undefined, stimuli: (<any>stimSol) as IStimuli };
        }

        this.startStimuli(stimSol.stimuli);
        
        return true;
    }

    startStimuli(stim: IStimuli) {
        this._signals._addItemsX.dispatch(this.parseStimuli(stim)); //"SingleChoice"
    }

    parseStimuli(stim: IStimuli) {
        const altToItem = (o: QnAAlternative, type: string) => <XItem>({ text: o.text, image: o.image, sound: o.sound, id: o.id, type: type });

        let items: XItem[] =(stim.questions as QnAAlternative[]).map(o => altToItem(o, "question"));
        if (stim.alternatives.length) {
            items = items.concat((stim.alternatives as QnAAlternative[]).map(o => altToItem(o, "alternative")));
        } else {
            items = items.concat({text: "", type: "input"}); // id: "", x: 1, y: 0, 
        }
        return { items: items, mode: stim.responseMode };
    }

    respond(value: string[]) {
        this.api.registerResponse(value).then(result => {
            // console.log("qnaresult", result);
            const final = () => {
                if (result?.meta) {
                    GameControllerUtils.updateLevelAndProgress(this._signals, result.meta);
                }
                GameControllerUtils.dispatchOnResult(this._signals, result);
            }

            if (result?.analysis?.isCorrect === false) {
                if (result.analysis.expectedResponse != null) {
                    //console.log("Expected:", result.analysis.expectedResponse);
                    const promise = this._signals._revealExpected.dispatch({ analysis: result.analysis });
                    if (promise) {
                        promise.then(() => {
                            final();
                        });
                        return;
                    }
                }
            }
            final();
        });
    }
}
