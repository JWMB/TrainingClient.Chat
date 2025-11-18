import { ObjectUtils } from "../../logiclib/utils";
import { ApiWrapper } from "../apiWrapper";
import { SignalX1, SignalX1Public } from "../signals";
import { GameControllerUtils, GameSignalsBase, Phase, type GameController, type GameSignalsPublic } from "./gameController";
import { type AddItemArgs } from "./wmController";

export interface GameSignalsPublicNVR extends GameSignalsPublic {
    get setDragTargets(): SignalX1Public<DragTargetsArgs>;
    get addItems(): SignalX1Public<AddItemArgs>;
}

export class GameSignalsNVR extends GameSignalsBase implements GameSignalsPublicNVR {
    _setDragTargets = new SignalX1<DragTargetsArgs>();
    get setDragTargets() { return this._setDragTargets.consumer; };

    _addItems = new SignalX1<AddItemArgs>();
    public get addItems() { return this._addItems.consumer; }
}

export type DragTargetsArgs = { items: {x: number, y: number, index: number }[]};

export class NVRController implements GameController {
    private _signals = new GameSignalsNVR();
    get signals(): GameSignalsPublicNVR { return this._signals; }
    // protected _signals = new GameSignalsBase();
    // get signals(): GameSignalsPublic { return this._signals; }

    constructor(protected api: ApiWrapper) { }

    async init() {
        const enterPhaseResultEx = await this.api.enterPhase();
        if (enterPhaseResultEx) {
        }
    }
    async start() {
        this._signals._phaseChange.dispatch({ phase: Phase.fetchStimulus });
        const stimSol = await this.api.nextStimuliAndSolution();
        // console.log("stims", stimSol);
        if (!stimSol) {
            this._signals._completed.dispatch({});
            return false;
        }

        // TODO: calculate index of slots
        this._signals._setDragTargets.dispatch({ 
            items: (stimSol.stimuli.emptySlots as { x: number, y: number}[]).map(o => ({ ...o, index: o.x })) });

        const allCards = stimSol.stimuli.questionCards.map((o: any) => ({ item: o, type: "Q"}))
            .concat(stimSol.stimuli.answerCards.map((o: any) => ({ item: o, type: "A"})));
        this._signals._addItems.dispatch({items:
            allCards.map((o: any) => ({ id: "", x: o.item.location.x, y: o.item.location.y, text: o.item.svg, type: o.type }))});

        return true;
    }

    async respond(response: { alternativeId: number, slotId: number}[]) {
        //const payload = ObjectUtils.arrayToObject(response, o => o.alternativeId.toString(), o => o.slotId)
        const payload = response.map(o => `${o.alternativeId}:${o.slotId}`).join(",");
        // console.log("payload", payload);
        const result = await this.api.registerResponse(payload);
        GameControllerUtils.dispatchOnResult(this._signals, result);
    }
}