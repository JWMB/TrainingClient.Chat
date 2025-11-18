import parser from 'yargs-parser'
import { ServiceProvider } from './logiclib/serviceProvider';
import { type ReactNode, createElement } from 'react';
import { text } from '@fortawesome/fontawesome-svg-core';

export interface ArgumentDefinition {
    name: string;
    type: "number" | "string" | "boolean";

    possibleValues?: string[];
    defaultValue?: string;

    description?: string;
    shortName?: string;
    required?: boolean;
    positional?: number;
}

export type CommandResult = {
    text?: string;
    element?: ReactNode | ReactNode[];
    error?: { message: string };
};
// TODO: use JsonSchema + tooling to handle arguments
export interface CommandDefinition {
    name: string;
    shortName?: string;
    description?: string;
    arguments?: ArgumentDefinition[];

    execute(args: {[key: string]: any}): Promise<CommandResult>;
}

// export abstract class CommandBase implements CommandDefinition {
//     abstract name: string;
//     shortName?: string | undefined;
//     description?: string | undefined;
//     arguments?: ArgumentDefinition[] | undefined;
//     async execute(args: { [key: string]: any; }) {
//         if (args["help"] != null)
//             return CommandShell.helpDefault(this);
//         return "";
//     }
// }

export class CommandShell {
    private registered: CommandDefinition[] = [];
    constructor() {
        this.registered = [
            new LoginCommand(),
            new StartTrainingSessionCommand(),
            new StartGameCommand(),
            new ListGameCommand(),
        ];

        this.registered.push(new ListCommandsCommand(this.registered));
    }

    parseArguments(cmd: CommandDefinition, commandline: string): { [key: string]: any } {
        const split = commandline.split(' ').slice(1);
        const parsed = parser(split.join(' '));
        // console.log("parsed", parsed);
        if (split.length < 1) return {};
        if (split.length === 1 && split[0] == "?") return { "help": "" };

        if (cmd.arguments == null || Object.keys(cmd.arguments).length == 0) return {};

        //console.log("args", Object.keys(parsed).filter(key => key != "_").map(o => ({ key: o, value: parsed[o]})));

        const args = Object.keys(parsed).filter(key => key != "_").map(key => {
            const splitKey = key.split(":");
            const key1 = splitKey[0];

            function createObj(items: string[]): string | { [key: string]: any } {
                if (items.length == 1) return items[0];
                const obj: { [key: string]: any } = {};
                obj[items[0]] = createObj(items.slice(1));
                return obj;
                // return items.length == 1 ? items[0] : ({ `${items[0]}`: createObj(items.slice(1))});
            }

            const found = cmd.arguments!.find(p => p.name.toLowerCase() == key1.toLowerCase())
                || cmd.arguments!.find(p => p.shortName?.toLowerCase() == key1.toLowerCase());
            
            splitKey.splice(0, 1);
            splitKey.push(parsed[key]);
            const value =  splitKey.length > 1 ? createObj(splitKey) : parsed[key1].trim();
            //     console.log("asda", found, splitKey);
            // }
            return { key: key1, arg: found, value: value }
        });
        const positional = parsed._.map((arg, i) => {
            return { value: arg.toString().trim(), arg: cmd.arguments!.find(o => o.positional === i) };
        });
        // console.log("positional", positional);
        positional.forEach(o => {
            if (o.arg == null) {
                console.log("no arg for" + o.value);
                return;
            }
            const found = args.find(a => a.arg?.name == o.arg!.name);
            if (found) {
                console.log("double arg", found, o);
            } else {
                args.push({ key: o.arg!.name, arg: o.arg!, value: o.value });
            }
        });

        console.log("args", args);
        const asObj: { [key: string]: any } = {};
        args.forEach(o => {
            asObj[o.arg!.name] = o.value
        });
        console.log("asObj", asObj);
        return asObj;
    }

    getParsedCommand(commandline: string) {
        const split = commandline.split(' ');
        const cmd = split[0].toLowerCase();
        const found = this.registered.find(o => o.name.toLowerCase() == cmd)
            || this.registered.find(o => o.shortName?.toLowerCase() == cmd);
        if (!found) return undefined;

        const parsed = this.parseArguments(found, commandline);
        return { command: found, arguments: parsed };
    }

    static helpDefault(cmd: CommandDefinition) {
        return `Help for ${cmd.name}:
        ${cmd.arguments?.map(o => `--${o.name} (${o.shortName}) ${o.type}: ${o.description}`).join("\n")}`;
    }
}

export class ListCommandsCommand implements CommandDefinition {
    name = "commands";
    shortName = "?";
    constructor(private commands: CommandDefinition[]) {
    }
    async execute(args: {[key: string]: any}) {
        return { text: `Available commands:\n${this.commands.map(o => o.name).join("\n")}` };
    }
}

export class StartGameCommand implements CommandDefinition {
    name = "game";
    arguments = [
        {
            name: "id",
            required: true,
            positional: 0
        },
        {
            name: "config",
            required: false,
            positional: 1
        }
    ] as ArgumentDefinition[];

    getArguments(args: {[key: string]: any}) {
        let config: { stimuliFactory: any } | null = null;
        
        if (args.config) {
            if (typeof args.config === "string") {
                if (args.config.indexOf("http") === 0) {
                    config = { stimuliFactory: { source: args.config } };
                } else {
                    let asJson: any = null; 
                    try { asJson = JSON.parse(args.config); } catch {}
                    if (asJson) {
                        config = { stimuliFactory: { asJson } };
                    }
                }
            } else {
                config = args.config;
            }
        }

        return { id: args["id"] as string || "", config: config};
    }

    async execute(args: {[key: string]: any}) {
        if (args["help"] != null) return { text: CommandShell.helpDefault(this) };

        const api = ServiceProvider.instance.apiWrapper;
        
        const typedArgs = this.getArguments(args);

        const gameId = typedArgs.id.toLowerCase(); //(args["id"] as string).toLowerCase();
        const availablex = await api.getAvailableActivities();
        if (availablex?.filter(o => o.id?.toLowerCase() == gameId).length == 0) {
            console.log("game not found", availablex, gameId);
            return { text: "Game not found" };
        }
        await api.exitPhase();
        await api.exitGame();

        await api.enterGame(gameId);
        console.log("Starting game...", typedArgs);

        let config: any = null;
        if (typedArgs.config) {
            config = { stimuliFactory: typedArgs.config as object };
        }
        await api.enterPhase(config);
        return { text: "getNextStimuli" };
    }
}

export class ListGameCommand implements CommandDefinition {
    name = "games";
    async execute(args: {[key: string]: any}) {
        if (args["help"] != null) return { text: CommandShell.helpDefault(this) };

        const api = ServiceProvider.instance.apiWrapper;

        const available = await api.getAvailableActivities();
        if (!available) {
            return { text: "No games found" };
        } else {
            return { text: available.map(o => o.id).join("\n"), element: available.map(o => createElement("a", { href: o.id }, o.id)) };
        }
    }
}

export class LoginCommand implements CommandDefinition {
    name = "login";
    arguments = [
        {
            name: "method",
            possibleValues: ["google", "microsoft", "anonymous"],
            defaultValue: "google",
            required: true,
            positional: 0
        },
        {
            name: "username",
            required: false,
            positional: 1
        }
    ] as ArgumentDefinition[];

    async execute(args: {[key: string]: any}) {
        if (args["help"] != null) return { text: CommandShell.helpDefault(this) };

        const method = args["method"];
        const url = `${ServiceProvider.instance.config.api.baseUrl}/Account/Signin/${method}?redirectUrl=${window.location.toString()}`;
        window.open(url, "_self"); // _blank

        return { text: `logging in with ${method}` };
    }
}

export class StartTrainingSessionCommand implements CommandDefinition {
    name = "starttrainingsession";
    shortName = "sts";
    description = "Start training session"
    arguments = [
        { name: "id", positional: 0 }
    ] as ArgumentDefinition[];

    async execute(args: { [key: string]: any; }) {
        const api = ServiceProvider.instance.apiWrapper;
        const loginResult = await api.login(args["id"]);
        console.log("loginResult", loginResult);
        return { text: `started session for ${args["id"]}` };
    }
}
