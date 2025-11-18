import type { GameSignalsInternal } from "./controllers/gameController";

export interface Cmd {
    type: string;
}
export interface Sleep extends Cmd {
    timeMs: number;
}
export interface Hilite extends Cmd {
    id: number;
    on: boolean;
}
export interface Enable extends Cmd {
    value: boolean;
}
export interface PromptUser extends Cmd {
}
export interface Text extends Cmd {
    value: string;
}

export class CommandSequenceExecuter {
    constructor(private signals: GameSignalsInternal) {
    }
    
    async executeSequence(cmds: Cmd[]) {
        // console.log("cmds", cmds);
        for (const cmd of cmds) {
            await this.execute(cmd);
        }
    }

    private execute(cmd: Cmd) {
        return new Promise<void>((res, rej) => {
            let result: Promise<void> | void = undefined;
            // console.log("cmd", cmd);
            switch (cmd.type) {
                case "text":
                    const t = cmd as Text;
                    result = this.signals._showText.dispatch({ value: t.value });
                    break;
                case "enable":
                    const e = cmd as Enable;
                    result = this.signals._enable.dispatch({ value: e.value });
                    break;
                case "hilite":
                    const h = cmd as Hilite;
                    // console.log("cmd hilite", cmd);
                    if (h.id == null) { console.error("cmd hilite", cmd); throw new Error("Cmd Hilite no id"); }
                    result = this.signals._hilite.dispatch({id: h.id.toString(), on: h.on});
                    break;
                case "sleep":
                    const s = cmd as Sleep;
                    setTimeout(res, s.timeMs);
                    return;
                case "promptuser":
                    result = this.signals._promptUser.dispatch();
                    break;
                default:
                    console.warn(`${cmd.type} not handled`);
                    break;
            };
            // console.log("cmd", cmd, result);
            if (result) {
                result.then(() => {
                    res();
                });
            } else {
                res();
            }
        })
    }
}
