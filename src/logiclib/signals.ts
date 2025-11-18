type CallWithTarget = {
    call: Function; //() => void;
    //call: (sender?: Object, args?: (any | undefined)[]) => void;
    target?: Object;
}

export class SignalXBase {
    protected registered: CallWithTarget[] = [];
    dispose() {
        this.registered = [];
    }
    protected _remove(func: Function) {
        const index = this.registered.findIndex(o => o.call == func); //.indexOf(func);
        if (index >= 0) {
            this.registered.splice(index, 1);
        }
    }
    removeByTarget(target: Object) {
        for (let i = this.registered.length - 1; i >= 0; i--) {
            if (this.registered[i].target == target) {
                this.registered.splice(i, 1);
            }
        }
    }
    removeAll() {
        this.registered = [];
    }
}

export class SignalX0Public {
    constructor(private signal: SignalX0) {
    }
    add(func: () => void) { this.signal.add(func); }
    remove(func: () => void) { this.signal.remove(func); }
}
export class SignalX0 extends SignalXBase {
    add(func: () => void) {
        this.registered.push(<Function>func);
    }
    remove(func: () => void) {
        this._remove(func);
    }
    dispatch() {
        const promises: (Promise<void> | void)[] = [];
        for (let i: number = 0; i < this.registered.length; i++) {
            const result = (<() => Promise<void> | void>this.registered[i])();
            if (result && typeof result === "object" && result.then != null) promises.push(result);
        }
        if (promises.length) {
            return new Promise<void>(res =>{
                Promise.all(promises).then(() => res());
            });
        }
    }
    get consumer() { return new SignalX0Public(this); }
}

export class SignalX1Public<T1> {
    constructor(private signal: SignalX1<T1>) {
    }
    add(func: (arg1: T1) => void | Promise<void>, target?: Object) { this.signal.add(func, target); }
    remove(func: (arg1: T1) => void) { this.signal.remove(func); }
    removeByTarget(target: Object) { this.signal.removeByTarget(target); }
}
// export interface ISignalX1Public<T1> {
//     add(func: (arg1: T1) => void | Promise<void>, target?: Object): void;
//     remove(func: (arg1: T1) => void): void;
//     removeByTarget(target: Object): void;
// }

export class SignalX1<T1> extends SignalXBase { // implements ISignalX1Public<T1> 
    add(func: (arg1: T1) => void, target?: Object) {
        this.registered.push({ call: func, target: target});
    }
    remove(func: (arg1: T1) => void) {
        this._remove(func);
    }
    dispatch(arg1: T1): void | Promise<void> {
        const promises: Promise<void>[] = []; 
        for (let i: number = 0; i < this.registered.length; i++) {
            const item = this.registered[i];
            let promise: void | Promise<void>;
            if (item.target) {
                promise = item.call.call(item.target, arg1);
            } else {
                promise = item.call(arg1);
            }
            if (promise) promises.push(promise);
            //(<(arg1: T1) => void>this.registered[i])(arg1);
        }
        if (promises.length) {
            return new Promise<void>(res =>{
                Promise.all(promises).then(r => res());
            });
        }
    }
    get consumer() { return new SignalX1Public<T1>(this); }
}

// export class SignalX2Public<T1, T2> {
//     constructor(private signal: SignalX2<T1, T2>) {
//     }
//     add(func: (arg1: T1, arg2: T2) => void, target?: Object) { this.signal.add(func, target); }
//     remove(func: (arg1: T1, arg2: T2) => void) { this.signal.remove(func); }
//     removeByTarget(target: Object) { this.signal.removeByTarget(target); }
// }
// export class SignalX2<T1, T2> extends SignalXBase {
//     add(func: (arg1: T1, arg2: T2) => void, target?: Object) {
//         this.registered.push({ call: func, target: target});
//     }
//     remove(func: (arg1: T1, arg2: T2) => void) {
//         this._remove(func);
//     }
//     dispatch(arg1: T1, arg2: T2) {
//         for (let i: number = 0; i < this.registered.length; i++) {
//             const item = this.registered[i];
//             if (item.target) {
//                 item.call.call(item.target, arg1, arg2);
//             } else {
//                 item.call(arg1, arg2);
//             }
//             // (<(arg1: T1, arg2: T2) => void>this.registered[i])(arg1, arg2);
//         }
//     }
//     get consumer() { return new SignalX2Public<T1, T2>(this); }
// }
