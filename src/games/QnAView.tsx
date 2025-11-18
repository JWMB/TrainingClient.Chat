import { useEffect, useReducer } from "react";
import type { QnAController, XItem } from "../logiclib/controllers/qnaController";
import type { IStimuli } from "../logiclib/nswagclient";
import { Phase } from "../logiclib/controllers/gameController";
import { stringIsHtml } from "../utils2";

function QnaView({controller, stimuli, onRespond}: { controller: QnAController, stimuli: IStimuli, onRespond?: (items: string[]) => void}) {
    const reducer = (
        state: {
            items: XItem[],
            progress: { id: string, value: number }[]
        }, 
        action: {
            // hilite?: HiliteArgs,
            // enable?: boolean,
            set?: XItem[],
            progress?: { id: string, value: number }[]
        }
    ) => {
        // if (action.hilite)
        //     return { ...state, buttons: state.buttons.map(o => ({...o, hilite: o.item.id == action.hilite?.id ? action.hilite.on : o.hilite} as ButtonWithState)) };
        // if (action.enable != null)
        //     return { ...state, buttons: state.buttons.map(o => ({...o, enabled: action.enable } as ButtonWithState)) };
        if (action.set)
            return { ...state, items: action.set };
        if (action.progress)
            return { ...state, progress: action.progress };
        return { ...state };
    };
    const [state, dispatch] = useReducer(reducer, { items: [], progress: [] });

    useEffect(() => {
            // console.log("useEffect", Date.now());
        // controller.signals.hilite.add(args => { dispatch({ hilite: args }); });
        // controller.signals.enable.add(args => { dispatch({ enable: args.value }); });
        controller.signals.responseAnalyzed.add(args => {
            console.log("responseAnalyzed", args);
            if (args.finished) {
                controller.start();
            }
        });
        controller.signals.phaseChange.add(args => {
            // hm, not triggered by QnA?
            if (args.phase == Phase.end) {
                // controller.start();
            }
        });
        controller.signals.progressUpdate.add(args => {
            // console.log("args.criteria", Object.keys(args.criteria).map(key => `${key}: ${args.criteria[key].percentage} `));
            dispatch({ progress: Object.keys(args.criteria).map(key => ({ id: key, value: args.criteria[key].percentage}))});
        });
        controller.signals.addItemsX.add(args => {
            // console.log("Mode", args.mode);
            dispatch({ set: args.items });
        });
        // if (controller instanceof WMGridController) {
        //     controller.signals.addItems.add(args => {
        //         dispatch({ set: args.items.map(o => ({ item: o, enabled: false, hilite: false })) });
        //     });

        //     controller.startStimuli(stimuli, undefined);
        // }
        // if (controller instanceof WMGridController)            
        //     controller.init({ phaseDefinition: { type: "", settings: { size: {x: 4, y: 4, z: 1}}}, meta: new Meta()});
        // else
        //     controller.init();
        if (stimuli)
            controller.startStimuli(stimuli);

    }, []);

    const handleClick = (id: string) => {
        // [`${response[0]}:${this.questionId}`]
        console.log("id, items", id, state.items);
        if (onRespond != null) {
            const found = state.items.filter(o => o.id == id);
            onRespond(found.map(o => o.text || ""));
        } else {
            const response = [`${id}:${state.items.filter(o => o.type === "question")[0].id}`];
            controller.respond(response);
        }
    };

    const renderItem = (item: XItem) => {
        // console.log("render", item);
        // if (item.type === "question") {
        // }
        return <div style={{maxWidth: "150px", maxHeight: "200px" }}>
        {item.image 
        ? item.image.indexOf("<svg") == 0 
            ? <img src={`data:image/svg+xml;utf8,${encodeURIComponent(item.image)}`}/>
            : <img src={item.image}/>
        : item.image }
        {item.text
            ? (stringIsHtml(item.text)
                ? <div dangerouslySetInnerHTML={{__html: item.text}}></div>
                : (item.type === "alternative" ? <button style={{  backgroundColor: "#fc5" }}>{item.text}</button> : <div>{item.text}</div>)
            )
            : null}
        </div>
        ;
    };

    return <>
    {state.items.filter(o => o.type === "question").map((o, i) => <span key={`q${i}`}>{renderItem(o)}</span>)}
    {state.items.filter(o => o.type === "alternative").map((o, i) => <span key={`a${i}`} onClick={e => handleClick(o.id || "")}>{renderItem(o)}</span>)}
    </>;
}

export default QnaView