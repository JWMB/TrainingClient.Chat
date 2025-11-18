import { useEffect, useReducer } from 'react';
// import './SvgButton.css';
import { WMGridController, type WMController } from '../logiclib/controllers/wmController';
import { Phase, type HiliteArgs, type Item } from '../logiclib/controllers/gameController';
import { Meta, type IStimuli } from '../logiclib/nswagclient';
import WmButton from './WmButton';


type ButtonWithState = { item: Item, hilite: boolean, enabled: boolean };
function WmGrid({controller, stimuli}: { controller: WMController, stimuli: IStimuli}) {
    const size = 0.3;
    const grid = { x: 4, y: 4 };
    const scale = 100 / grid.x;

    const reducer = (
        state: {
            buttons: ButtonWithState[],
            progress: { id: string, value: number }[]
        }, 
        action: {
            hilite?: HiliteArgs,
            enable?: boolean,
            set?: ButtonWithState[],
            progress?: { id: string, value: number }[]
        }
    ) => {
        if (action.hilite)
            return { ...state, buttons: state.buttons.map(o => ({...o, hilite: o.item.id == action.hilite?.id ? action.hilite.on : o.hilite} as ButtonWithState)) };
        if (action.enable != null)
            return { ...state, buttons: state.buttons.map(o => ({...o, enabled: action.enable } as ButtonWithState)) };
        if (action.set)
            return { ...state, buttons: action.set };
        if (action.progress)
            return { ...state, progress: action.progress };
        return { ...state };
    };
    const [state, dispatch] = useReducer(reducer, { buttons: [], progress: [] });

    const buttonStates = state.buttons;
    useEffect(() => {
        // console.log("useEffect", Date.now());
        controller.signals.hilite.add(args => { dispatch({ hilite: args }); });
        controller.signals.enable.add(args => { dispatch({ enable: args.value }); });
        controller.signals.responseAnalyzed.add(args => {
            if (args.finished) {
            }
        });
        controller.signals.phaseChange.add(args => {
            if (args.phase == Phase.end) {
                controller.start();
            }
        });
        controller.signals.progressUpdate.add(args => {
            // console.log("args.criteria", Object.keys(args.criteria).map(key => `${key}: ${args.criteria[key].percentage} `));
            dispatch({ progress: Object.keys(args.criteria).map(key => ({ id: key, value: args.criteria[key].percentage}))});
        });
        if (controller instanceof WMGridController) {
            controller.signals.addItems.add(args => {
                dispatch({ set: args.items.map(o => ({ item: o, enabled: false, hilite: false })) });
            });

            controller.startStimuli(stimuli, undefined);
        }
        if (controller instanceof WMGridController)            
            controller.init({ phaseDefinition: { type: "", settings: { size: {x: 4, y: 4, z: 1}}}, meta: new Meta()});
        else
            controller.init();
    }, []);

    const handleClick = (id: string) => {
        controller.click(id);
    }

    return <>
        <svg>
            {buttonStates.map((p, i) => 
            <WmButton key={`${i}`} onClick={() => handleClick(p.item.id)}
                hilite={p.hilite} disabled={!p.enabled} x={(p.item.x + 0.5) * scale} y={(p.item.y + 0.5) * scale} size={size * scale}>
            </WmButton>)}
        </svg>
        {state.progress.map(o => <progress style={{accentColor: (o.id == "end" ? "red" : "blue")}} key={o.id} value={o.value} max={1}></progress>)}
    </>
}

export default WmGrid;