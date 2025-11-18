import { ApiWrapper } from "../apiWrapper";
import { CriterionInfo, IResponseAnalysisResult, ISolution, IStimuli, ResponseResultExtended } from "../nswagclient";
import { type Cmd, type Enable, type Hilite, type Sleep, type Text, type PromptUser } from "../presentationCommands";
import type { CommandApi } from "./commandApi";

export class CommandApiProxyWM implements CommandApi {
    constructor(private api: ApiWrapper) {
    }
    private solution: number[] = [];
    private userResponse: number[] = [];

    async getStimulus() {
        const response = await this.api.nextStimuliAndSolution(); //nextStimuliAndSolution nextStimuli
        if (!response) {
            return null;
        }
        const commands = this.setStimuli(response.stimuli, response.solution);
        return { stim: response.stimuli, solution: this.solution, commands: commands };
    }

    setStimuli(stimuli: IStimuli, solution?: ISolution) {
        const sequence = (<any>stimuli).sequence as number[]; // TODO: typing
        this.solution = solution?.values || sequence; // TODO: no - get from server, could be reversed or otherwise manipulated 
        this.userResponse = [];
        return CommandApiProxyWM.getSequenceCommands(sequence);
    }

    async postResponse(value: any) {
        if (typeof value === "string") {
            if (parseFloat(value).toString() == value) {
                value = parseFloat(value);
            }
        }
        if (typeof value === "number") {
            const analysis = this.analyzeResponse(value);
            let result = <ResponseResultExtended>{
                analysis: analysis,
                meta: { level: {}, endCriteria:  <{[key:string]: CriterionInfo}>{}  }
            };
            if (analysis.isFinished) {
                const tmp = await this.api.registerResponse(this.userResponse);
                if (!tmp) throw new Error("");
                //console.log("respres.meta", tmp.meta.level, tmp.meta.progress);
                result = tmp;
            }
            const commands = analysis.isCorrect
                ? []
                : this.getBlinkCommands(this.solution[this.userResponse.length - 1]);
            return { result, commands };
        } else {
            throw new Error("Not a number");
        }
    }

    private analyzeResponse(value: number): IResponseAnalysisResult {
        this.userResponse.push(value);
        if (this.userResponse.length > this.solution.length) {
            console.warn("huh?");
            return <IResponseAnalysisResult>{ isFinished: true, isCorrect: false };
        } else {
            const correct = value == this.solution[this.userResponse.length - 1];
            return <IResponseAnalysisResult>{ 
                isFinished: correct ? this.userResponse.length == this.solution.length : true,
                isCorrect: correct };
        }
    }

    private getBlinkCommands(id: number): Cmd[] {
        return Array.from(Array(4)).map(_ => [
            <Hilite>{ type:"hilite", id: id, on: true},
            <Sleep>{ type:"sleep", timeMs: 100},
            <Hilite>{ type:"hilite", id: id, on: false},
            <Sleep>{ type:"sleep", timeMs: 100},
        ]).flat().concat([
            <Sleep>{ type:"sleep", timeMs: 300}
        ]);
    }

    private static getSequenceCommands(sequence: number[]): Cmd[] {
        const forItems = sequence.map(o => [
            <Hilite>{ type:"hilite", id: o, on: true},
            <Sleep>{ type:"sleep", timeMs: 1000},
            <Hilite>{ type:"hilite", id: o, on: false},
            <Sleep>{ type:"sleep", timeMs: 500},
        ]).flat();
        // console.log("getSequenceCommands", forItems);

        return (<Cmd[]>[
            <Enable>{ type: "enable", value: false },
            <Sleep>{ type:"sleep", timeMs: 300 },
        ])
        .concat(forItems)
        .concat([
            <Text>{ type: "text", value: "Your turn" },
            <PromptUser>{ type: "promptuser" },
            // <Sleep>{ type:"sleep", timeMs: 1000},
            <Text>{ type: "text", value: "" },
            <Enable>{ type: "enable", value: true },
        ]);
    }
}
