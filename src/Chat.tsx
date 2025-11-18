import { ChatContainer, InputToolbox, MainContainer, Message, MessageInput, MessageList, type MessageModel, type MessagePayload }
    from "@chatscope/chat-ui-kit-react";
import { useEffect, useReducer, type JSX } from "react";
import { ServiceProvider } from "./logiclib/serviceProvider";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHand, faQuestionCircle } from "@fortawesome/free-solid-svg-icons";
import WmGrid from "./games/WmGrid";
import { WMGridController } from "./logiclib/controllers/wmController";
import { CommandShell, StartGameCommand } from "./Commands";
import { InputHistory } from "./InputHistory";
import { QnAController } from "./logiclib/controllers/qnaController";
import QnaView from "./games/QnAView";
import { ChatButton } from "./ChatButton";
import { marked } from 'marked';
import { getCookie, getCookies, stringIsHtml } from "./utils2";

class StupidGlobalState {
    static loggedIn: boolean = false;
    static currentGameId?: string;
}

export type ChatButton = {
    id: string;
    text: string;
    href?: string;
}
export interface MessageModelEx extends MessageModel {
    customComponent?: JSX.Element;
}

function Chat() {
    const loggedInAs = getCookies().LoggedIn;
    const initialMessage: MessageModel = {
            message: loggedInAs == null
                ? "Logga in" : `Du är inloggad som ${decodeURIComponent(loggedInAs)}. Nu börjar läxförhöret!`,
            sentTime: "just now",
            sender: "Bot",
            direction: "incoming",
            position: 0,
            payload: loggedInAs == null 
                ? null : { buttons: [ 
                    { id: "login_google", text: "Logga in med Google", href: `${ServiceProvider.instance.config.api.baseUrl}/Account/Signin/Google?redirectUrl=${window.location.toString()}` },
                    { id: "login_microsoft", text: "Logga in med Microsoft", href: "/Account/Signin/Microsoft" },
                    { id: "login_test", text: "Anonymt testkonto", cmd: "" } ] }
        };

    const reducer = (
        state: {
            inputHistory?: InputHistory,
            historyIndex?: number,
            // currentGameId?: string,
            messages: MessageModel[]
        }, action: {
            addMessage?: { message: MessageModel, id?: string },
            // setCurrentGame?: { id: string }
        }) => {
        if (action.addMessage) {
            if (state.inputHistory && action.addMessage.message.message && action.addMessage.message.sender == null) {
                state.inputHistory.add(action.addMessage.message.message);
            }
            return { ...state, messages: state.messages.concat([action.addMessage.message]) };
        }
        // if (action.setCurrentGame)
        //     return { ...state, currentGameId: action.setCurrentGame.id };
        return state;
    };

    const [state, dispatch] = useReducer(reducer, { messages: [ initialMessage ], inputHistory: new InputHistory() });
    const inputDisabled = false;
    const api = ServiceProvider.instance.apiWrapper;

    const addMessage = (m: string, sender?: string, payload?: MessagePayload) => {
        const message = { 
            message: m,
            direction: sender ? "incoming" : "outgoing",
            sender: sender,
            sentTime: new Date(Date.now()).toDateString(),
            payload: payload
         } as MessageModel;
        //  if (payload) console.log("payload", payload);
        dispatch({ addMessage: { message: message } }); // id: Math.random().toString()
    };

    const getCommand = (str: string) => {
        switch (str) {
            case "❓":
            case "❔":
            case "⁉️":
            case "?":
                 return "hint";
            case "🤚":
                return "raise_hand";
            default:
                return null;
        }
    }

    const shell = new CommandShell();

    const sendMessage = async (m: string) => {
        m = m.trim();
        addMessage(m);

        if (m.startsWith("/")) {
            const found = shell.getParsedCommand(m.substring(1).trim());
            if (found) {
                console.log("found command", found);
                const result = await found.command.execute(found.arguments);
                if (result.error) {
                    addMessage(result.error.message, "bot")
                    return;
                }
                // console.log("cmd result", result);
                const el = result.element == null ? null : Array.isArray(result.element) ? <>{result.element}</> : result.element;
                // TODO: design to track this properly
                if (found.command instanceof StartGameCommand) {
                    StupidGlobalState.currentGameId = found.command.getArguments(found.arguments).id;
                    //dispatch({ setCurrentGame: { id: found.command.getArguments(found.arguments).id }});
                }
                if (result.text) {
                    if (result.text === "getNextStimuli") {
                        await getNextStimuli();
                    } else {
                        addMessage(result.text, "bot", el);
                    }
                }
            } else {
                addMessage("Unknown command (try /?)", "bot");
            }
            return;
        }

        if (StupidGlobalState.currentGameId != null) {
            const command = getCommand(m);
            api.registerResponse(command ? `cmd:${command}` : m).then(res => {
                if (res == null) {
                    addMessage("Something went wrong", "bot");
                } else {
                    // console.log(res);
                    let fetchNext = false;
                    let msg = "?!";
                    if (res.analysis != null) {
                        const cmdResponse = res.analysis.cmdResponse;
                        if (cmdResponse) {
                            // console.log("res.analysis.cmdResponse", cmdResponse);
                            if (cmdResponse.cmd == "toc") {
                                const getTitle = (depth: number, title: string) => `${Array(depth).fill('').join('-')}${title}`;
                                const headers: { depth: number, title: string, url?: string, description?: string }[] = cmdResponse.data;
                                const handleClick = (url?: string) => {
                                    if (url) {
                                        // console.log("url", url);
                                        sendMessage(url);
                                    }
                                };
                                const htmlX = <>
                                {headers.map(o => <div>
                                    {o.url
                                    ? <a href={`#${o.url}`} onClick={() => handleClick(o.url)} title={o.description}>{getTitle(o.depth, o.title)}</a>
                                    : <span>{getTitle(o.depth, o.title)}</span>}
                                </div>)}
                                </>;
                                addMessage("", "bot", htmlX);
                                return;
                            }
                        }
                        msg = res.analysis?.hint as string
                            || (res.analysis?.isCorrect ? "Bravo!" : (res.analysis.isFinished ? "Fel, vi tar nästa" : "Fel, försök igen"));

                        if (res.analysis.isFinished) {
                            if (res.meta?.endCriteria) {
                                // const endP = res.meta.endCriteria["end"]?.percentage || 0;
                                const targetP = res.meta.endCriteria["target"]?.percentage || 0;
                                msg += ` (${Math.round(100 * targetP)}% klar)`;
                                fetchNext = true;
                            }
                        }

                    }
                    addMessage(msg, "bot");

                    if (fetchNext) {
                        getNextStimuli();
                    }
                }
            });
        }
    };

    const getNextStimuli = async () => {
        const stim = await api.nextStimuli();
        // console.log("getNext", stim, Math.random());
        let payload: MessagePayload = undefined;
        if (stim?.type == "WM_GRID") {
            const wmCtrl = new WMGridController(api);
            payload = <WmGrid controller={wmCtrl} stimuli={stim} ></WmGrid>;
        } else if (stim?.type == "QnA") {
            const qnaCtrl = new QnAController(api);
            const handleResponse = (response: string[]) => {
                console.log("aaa", response, stim);
                sendMessage(response.join(","));
            }
            payload = <QnaView controller={qnaCtrl} stimuli={stim} onRespond={handleResponse} />;
        }
        addMessage(stim?.problemString || "N/A", "bot", payload);
    }

    const login = async () => {
        if (StupidGlobalState.loggedIn) return;
        await sendMessage("/starttrainingsession testuser");
        // console.log("LOGIN");
        //await api.login("testuser");
        StupidGlobalState.loggedIn = true;

        //console.log(shell.getParsedCommand("game curricullm --config:source abcde"));

        //await sendMessage("/game curricullm");
        // await sendMessage("cmd:toc");
    };

    // const enterGame = async (id: string, config?: any) => {
    //     await api.enterGame(id); //curricullm wm_grid
    //     // const problemSource = new URLSearchParams(window.location.search).get("source");
    //     // let config: any = null;
    //     // if (problemSource) {
    //     //     config = { stimuliFactory: { source: problemSource } };
    //     // }
    //     await api.enterPhase(config);
    //     console.log("entr");
    //     await getNextStimuli();
    // }

    useEffect(() => {
        login();
    }, []);

    const resolveMessageContent = (message: MessageModel, index: number) => {
        let jsx: JSX.Element | null = null;
        let html: string | null = null;
        if (message.payload) {
            const asAny = message.payload as any;
            if (asAny.buttons) {
                const handleClick = (btn: ChatButton) => {
                    if (btn.href) {
                        const url = btn.href; //`https://localhost:7206${btn.href}`;
                        window.open(url, "_self"); // _blank
                        //fetch().then(o => console.log("sws", o));
                    }
                }
                const buttons = asAny.buttons as ChatButton[];
                jsx = <>{buttons.map(o => <ChatButton onClick={() => handleClick(o)} key={`${o.id}`}>{o.text}</ChatButton>)}</>;
            } else {

                const probablyReactElement = typeof asAny.type === "function" || asAny.type.toString().indexOf(`Symbol(react`) === 0;
                // console.log("react payload", asAny.type.toString(), probablyReactElement);
                if (probablyReactElement) {
                    jsx = message.payload as JSX.Element
                }
            }
        }

        if (message.message) {
            if (message.message.indexOf("##") >= 0) { // temp test
                message.message = marked.parse(message.message) as string;
            }
            if (stringIsHtml(message.message)) {
                html = message.message;
            }
        }
        return <Message key={index} model={message} style={{backgroundColor: "#00000000", color: "green"}}>
            {jsx ? <Message.CustomContent style={{backgroundColor: "#00000000", color: "green"}}>{jsx}</Message.CustomContent> : null}
            {!jsx && html ? <Message.HtmlContent html={html}></Message.HtmlContent> : null}
            {!jsx && !html && message.message ? <Message.TextContent>{message.message}</Message.TextContent> : null}
        </Message>
    }

    const handleKeyDown = (key: string) => {
        if (state.inputHistory && key === "ArrowUp" || key === "ArrowDown") {
            const cmd = state.inputHistory!.getFromHistory(key == "ArrowUp" ? -1 : 1, state.historyIndex, state.messages.filter(o => o.sender == null));
            console.log("cmd!", cmd);
        }
    }

    return <>
        <div style={{ textAlign: "initial", position: "relative", height: "500px", width: "400px" }}>
            <MainContainer>
                <ChatContainer>
                    <MessageList>
                        {state.messages.map((m, i) => resolveMessageContent(m, i))}
                    </MessageList>
                    <MessageInput disabled={inputDisabled} sendOnReturnDisabled={false} attachButton={false} placeholder="Type message here" onKeyDown={e => handleKeyDown(e.key)} onSend={e => sendMessage(e)} >
                    </MessageInput>
                    <InputToolbox>
                        <FontAwesomeIcon className="fa-button" icon={faHand} color="#6ea9d7" onClick={() => sendMessage("🤚")} />
                        <FontAwesomeIcon className="fa-button" icon={faQuestionCircle} color="#6ea9d7" onClick={() => sendMessage("❔")} />
                    </InputToolbox>
                </ChatContainer>
            </MainContainer>
        </div>
    </>
}

export default Chat;