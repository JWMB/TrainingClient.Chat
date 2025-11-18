import { ISolution, IStimuli, ResponseResultExtended } from "../nswagclient";
import { type Cmd } from "../presentationCommands";

export interface CommandApi {
    getStimulus(): Promise<{stim: IStimuli, commands: Cmd[]} | null>;
    postResponse(value: any): Promise<{result: ResponseResultExtended, commands: Cmd[]}>;
    setStimuli(stimuli: IStimuli, solution?: ISolution): Cmd[];
}
