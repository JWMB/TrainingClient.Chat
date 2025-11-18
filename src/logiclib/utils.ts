const reduceWith = (vals: number[], func: (p: number, c: number) => number) => vals.length ? vals.reduce(func) : 0;

export function max(array: number[]) {
    return reduceWith(array, (p, c) => Math.max(p, c));
}

export function setBackground(background: string) {
    // onMount(() => {
        let current = document.body.style["backgroundImage"];
        document.body.style["backgroundImage"] = background;
    //     return () =>  document.body.style["backgroundImage"] = current;
    // })
}

export class RndUtils {
    static randomItem<T>(arr: T[]) {
        return arr[RndUtils.randomInt(arr.length)];
    }
    static randomInt(maxExclusive: number) {
        return Math.floor(Math.random() * maxExclusive)
    }
    static randomIntBetween(min: number, maxExclusive: number) {
        return RndUtils.randomInt(maxExclusive - min) + min;
    }
    static randomRange(min: number, max: number, returnFloat?: boolean) {
        const val = (Math.random() * (max - min)) + min;
        return returnFloat === false ? Math.round(val) : val;
    }
    static randomize(arr: any[]) {
        const o = arr.slice(0);
        for (let j, x, i = o.length; i; j = Math.floor(Math.random() * i), x = o[--i], o[i] = o[j], o[j] = x)
            ;
        return o;
    }
}

export class ArrayUtils {
    static range(start: number, endInclusive: number) {
        return Array.from({length: endInclusive - start + 1}, (_, i) => i + start)
    }
    static groupBy<TItem, TKey, TNewItem>(array: TItem[], keySelector: (item: TItem) => TKey, valueSelector: (item: TItem) => TNewItem) { //}, sortKeys = alphabeticalSorting, sortValues = null) {
        // if (!keySelector) return [{ key: "", values: array }]
        // const groups: TKey[] = [];
        const groupMap = new Map<TKey, TNewItem[]>();
        for (let i = 0; i < array.length; i++) {
            const item = array[i];
            const newItem = valueSelector(item);
            const key = keySelector(item);
            if (!groupMap.has(key)) {
                groupMap.set(key, [newItem]);
            } else {
                groupMap.get(key)!.push(newItem);
            }
        }

        // if (sortValues)
        // 	groups.forEach(g => g.values.sort(sortValues));
        // if (sortKeys) {
        // 	return Object.keys(groupMap).sort(sortKeys).map(k => groupMap[k]);
        // }
        return groupMap;
    }
}

export class MapUtils {
    static create<TKey, TValue>(items: TValue[], keyGetter: ((item: TValue) => TKey)) {
        const map = new Map<TKey, TValue>();
        items.forEach(item => map.set(keyGetter(item), item));
        return map;
    }
    static toObject<TKey, TValue>(map: Map<TKey, TValue>, keyToString: (key: TKey) => string) {
        const result: { [key: string]: TValue} = {};
        for (const k of map) {
            result[keyToString(k[0])] = k[1];
        }
        return result;
    }
}

export class StringUtils {
    static splitByUppercase(str: string) {
        const result = [];
        let start = 0;
        for (let i = 0; i < str.length; i++) {
            const c = str[i];
            if (c === c.toUpperCase()) {
                result.push(str.substring(start, i));
                start = i;
            }
        }
        if (start < str.length)
            result.push(str.substring(start));
        return result;
    }
}

export class ObjectUtils {
    //groupBy<T>(arr: T[]) {  
    static setPropertyByPath(obj: any, path: string | string[], value: any) {
        if (typeof path === "string") path = path.split(".");
        const lastProp = path[path.length - 1];
        const taillessPath = path.slice(0, path.length - 1);
        for (const p of taillessPath) {
            let next = obj[p];
            if (next == null) {
                next = {};
                obj[p] = next;
            }
            obj = next;
        }
        obj[lastProp] = value;
    }

    static deepEqual(a: any, b: any) {
        if (typeof a !== typeof b) return false;
        if (a === null && b !== null) return false;
        if (a === undefined && b !== undefined) return false;
        if (Array.isArray(a)) {
            if (!Array.isArray(b)) return false;
            if (a.length != b.length) return false;
            for (let i = 0; i < a.length; i++) {
                if (!ObjectUtils.deepEqual(a[i], b[i])) return false;
            }
            return true;
        }
        if (typeof a === "object") {
            const keys = Object.keys(a);
            if (!ObjectUtils.deepEqual(keys, Object.keys(b))) return false;
            for (const k of keys) {
                if (!ObjectUtils.deepEqual(a[k], b[k])) return false;
            }
            return true;
        }
        return a === b;
    }
    static deepCopy(obj: any): any {
        if (obj == null) return obj;
        if (typeof obj === "object") {
            if (Array.isArray(obj)) {
                return obj.map(o => ObjectUtils.deepCopy(o));
            }
            const result: any = {};
            for (const key of Object.keys(obj)) {
                result[key] = ObjectUtils.deepCopy(obj[key]);
            }
            return result;
        }
        return obj;
    }

    static arrayToObject<T, TResult>(arr: T[], getKey: (item: T) => string, getValue: (item: T) => TResult) {
        const result: {[key: string]: TResult} = {};
        arr.forEach(o => {
            result[getKey(o)] = getValue(o);
        });
        return result;
    }
    static getProperties(obj: Object): string[] {
        const result: string[] = [];
        for (const k in obj) {
            if (obj.hasOwnProperty(k)) {
                result.push(k);
            }
        }
        return result;
    }

    static getPropValue<T>(obj: Object, prop: string, fallback: T) {
        // return (<any>obj)[prop] as T || fallback;
        return ObjectUtils.getValueGetter(obj, prop, fallback)();
    }

    static getPropertyDescriptor(obj: Object, prop: string, requireGetter = false, requireSetter = false) {
        let proto = Object.getPrototypeOf(obj);
        while (proto) {
            // console.log(proto);
            const descr = Object.getOwnPropertyDescriptor(proto, prop);
            if (descr) {
                if (requireGetter && !descr.get) {
                } else { 
                    if (requireSetter && !descr.set) {
                    } else {
                        return descr;
                    }
                }
            }
            proto = Object.getPrototypeOf(proto);
        }
        return null;
    }

    static getValueSetter<T>(obj: Object, prop: string) {
        if (obj.hasOwnProperty(prop)) {
            return (v: any) => (<any>obj)[prop] = v;
        } else {
            const descr = ObjectUtils.getPropertyDescriptor(obj, prop, false, true);
            if (descr?.set) {
                return (v: any) => {
                    if (descr?.set) {
                        // descr.set.bind(obj)(v);
                        descr.set.apply(obj, [v]);
                    }
                };
            }
        }
        return null;
    }

    static getValueGetter<T>(obj: Object, prop: string, fallback: T) {
        if (obj.hasOwnProperty(prop)) {
            return () => (<any>obj)[prop] as T;
        } else {
            const descr = ObjectUtils.getPropertyDescriptor(obj, prop, true);
            if (descr?.get) {
                return () => {
                    const val = descr.get?.apply(obj); // descr.get?.bind(obj)() as T || fallback;
                    return val == null ? fallback : val;
                };
            }
            return () => fallback;
        }
    }

    static getClassName(obj: any) {
        const str = typeof obj === "function" ? obj.toString() : (<Object>obj).constructor.toString();
        const m = str.match(/(function |class )(\w+)/);
        //var str = (<Object>obj).constructor ? (<Object>obj).constructor.toString() : obj.toString()
        return m && m.length > 1 ? m[2] : null;
    }

    static isOfType(obj: any, checkAgainstConstructor: any): boolean {
        if (!obj) return false;
        while (true) {
            if (!obj.constructor) { return false; }
            if (obj.constructor === checkAgainstConstructor) { return true; }
            obj = obj.__proto__;
            if (!obj) { return false; }
        }
    }

    static merge(objMergeInto: any, objMergeFrom: any, deep: boolean = false, noNullingTypedProperties: boolean = true): any {
        if (!objMergeFrom || !objMergeInto) {
            return objMergeInto;
        }
        for (const k in objMergeFrom) {
            if (objMergeFrom.hasOwnProperty(k)) {
                const val = objMergeFrom[k];
                if (val != null && deep && typeof val == "object") {
                    if (objMergeInto[k] == null) {
                        if (val.constructor === Array) {
                            objMergeInto[k] = [];
                        } else {
                            objMergeInto[k] = {};
                        }
                    }
                    ObjectUtils.merge(objMergeInto[k], val, true);
                } else {
                    if (val === null) {
                        const org = objMergeInto[k];
                        if (org === null) {
                            continue;
                        }
                        if (noNullingTypedProperties && typeof org == "object") {
                            const constr = org.constructor.toString();
                            if (constr.indexOf("function Object()") !== 0) { //|| org.constructor === Array
                                continue;
                            }
                        }
                    }
                    objMergeInto[k] = val;
                }
            }
        }
        return objMergeInto;
    }

    static override(object: any, settings: any, params: any = null) {
        ObjectUtils.getProperties(settings).forEach(_ => {
            let currentVal: any = object[_];
            if (typeof currentVal == "undefined") {
                console.log("undef", object);
                throw Error(`Property not defined: ${_} ${object}`);
            }
            let setting = settings[_];
            const settingType = typeof setting;
            if (settingType == "object" && setting != null) {
                if (setting["_class"]) {
                    const instance = Instantiator.i.instantiate(setting["_class"]);
                    delete setting["_class"];
                    object[_] = instance;
                    currentVal = instance;
                }
            }
            if (settingType == "undefined") {
                return;
            }
            const currentType = typeof currentVal;
            if (currentVal == null) { //only instance variables should be null
                //if (typeof setting == "string") {
                //    if ((<string>setting).length > 0) {
                if (settingType == "string" && (<string>setting).length > 0) {
                    object[_] = Instantiator.i.instantiate(setting);
                    //}
                } else {
                    object[_] = setting;
                }
            } else if (currentType == "object") {
                if (settingType == "string" && (<string>setting).length > 0) {
                    object[_] = Instantiator.i.instantiate(setting);
                } else if (setting.constructor == Array) {
                    object[_] = setting;
                    if (params && params.subInstantiate) {
                        for (let j = 0; j < setting.length; j++) {
                            const subs = setting[j];
                            if (subs._class) {
                                const tmpObj = Instantiator.i.instantiate(subs._class);
                                delete subs["_class"];
                                ObjectUtils.override(tmpObj, subs);
                                setting[j] = tmpObj;
                            }
                        }
                    }
                } else {
                    ObjectUtils.override(currentVal, setting);
                }
            } else {
                if (currentType !== settingType) {
                    if (currentType == "number") {
                        setting = parseFloat(setting);
                    } else if (setting == null) {
                    } else {
                        //console.log("conversion missing");
                    }
                }
                object[_] = setting;
            }
        });
    }

    static recGetDiff(compareThis: any, againstThis: any): any {
        if (compareThis.constructor == Array) {
            if (againstThis.constructor == Array) {
                return null;
            }
        }
        const p1 = ObjectUtils.getProperties(compareThis);
        const p2 = ObjectUtils.getProperties(againstThis);
        const result: any = {};
        for (let p of p1) {
            const index = p2.indexOf(p);
            if (index < 0) {
                result[p] = compareThis[p];
            } else {
                p2.splice(index, 1);
                const v1 = compareThis[p];
                const v2 = againstThis[p];
                if (v1 == null) {
                    if (v2 == null) {
                        continue;
                    }
                    result[p] = "__REMOVED__";
                } else if (v2 == null) {
                    result[p] = v1;
                } else {
                    const t1 = typeof v1;
                    const t2 = typeof v2;
                    if (t1 != t2) {
                        result[p] = v1;
                    } else {
                        if (t1 == "object" && t2 == "object") {
                            const tmp = ObjectUtils.recGetDiff(compareThis[p], againstThis[p]);
                            if (tmp) {
                                result[p] = tmp;
                            }
                        } else if (v1 != v2) {
                            result[p] = v1;
                        }
                    }
                }
            }
        }
        for (let p of p2) {
            result[p] = "__REMOVED__"; //againstThis[p];
        }
        return ObjectUtils.getProperties(result).length ? result : null;
    }
}

export class Instantiator {
    private static _instance: Instantiator;
    static get i(): Instantiator {
        if (!Instantiator._instance) {
            Instantiator._instance = new Instantiator();
        }
        return Instantiator._instance;
    }
    rootsNoScan: Object[] = [];
    //defaultRoots: any[] = [];
    classNameToPath = new Map<string, {path: string, module?: Object, constructor?: Function}>();
    scan(roots: any[]) {
        roots.forEach(_ => this._recScan(_, _, ""));
    }
    private _recScan(parent: any, rootModule: Object, currentPath: string) {
        const props = ObjectUtils.getProperties(parent);
        props.forEach(_ => {
            const f = parent[_];
            const type = typeof f;
            if (type == "object") {
                this._recScan(f, rootModule, currentPath + "." + _);
            } else if (type == "function") {
                if (f.onInstantiatorScan) {
                    f.onInstantiatorScan(f);
                }
                this.classNameToPath.set(_, { path: currentPath, module: rootModule, constructor: f });
            }
        });
    }

    getClassName(obj: any) {
        return ObjectUtils.getClassName(obj);
    }
    getClassNamesByRegex(rx: RegExp): string[] {
        return Array.from(this.classNameToPath)
            .map(o => o[0])
            .filter(_ => {
                const r = rx.exec(_);
                return r && r.length > 0;
        });
    }

    addClassConstructor(classFunc: Function, overrideKey?: string | ((name: string) => string)) {
        let name: string;
        if (overrideKey) {
            if (typeof overrideKey === "string") {
                name = overrideKey;
            } else {
                name = this.getClassName(classFunc);
                name = overrideKey(name || "");
            }
        } else {
            name = this.getClassName(classFunc);
        }
        if (!name) {
            console.error("Name not found", classFunc);
            return;
        }
        this.classNameToPath.set(name, { path: "", constructor: classFunc });
    }

    addClass(fullClassName: string, rootModule: Object, classFunc?: Function) {
        const split = fullClassName.split(".");
        const path = split.slice(0, split.length - 1);
        if (!classFunc) {
            classFunc = this.getClassFunc(rootModule, fullClassName);
        }
        const className = split[split.length - 1];
        if (this.classNameToPath.has(className)) {
            throw Error(`Duplicate class name: ${className}`);
        }
        this.classNameToPath.set(className, { path: path.join("."), module: rootModule, constructor: classFunc });
    }

    instantiate(className: string | Function, ...constructorArgs: any[]): Object {
        const obj = this._instantiate(className, ...constructorArgs);
        if (obj == null) {
            throw Error(`No class found: ${className}`);
        }
        return obj;
    }
    instantiateNoThrow(className: string | Function, ...constructorArgs: any[]): Object | null {
        try {
            return this._instantiate(className, ...constructorArgs);
        } catch (err) {
            return null;
        }
    }

    instantiateNoThrowIfEmpty(className: string, ...constructorArgs: any[]): Object | null {
        if (!className) return null;
        return this.instantiate(className, ...constructorArgs);
    }

    getClass(className: string): Function | null {
        const split = className.split(".");
        className = split[split.length - 1];
        const info = this.classNameToPath.get(className);
        if (info) {
            return info.constructor || null;
        } else { //Try with rootsNoScan
            let f: Function | undefined;
            for (const r of this.rootsNoScan) {
                f = this.getClassFunc(r, className);
                if (f) { break; }
            }
            if (!f) { return null; }
            //TODO: add to cached list?
            return f;
        }
    }
    private getClassFunc(rootModule: Object, path: string): Function | undefined {
        const split = path.split(".");
        const className = split[split.length - 1];
        split.splice(split.length - 1, 1);
        let parent = <any>rootModule;
        for (const n of split) {
            parent = parent[n];
            if (!parent) { break; }
        }
        if (!parent) {
            return undefined;
        }
        return parent[className];
    }
    private _instantiate(className: string | Function, ...constructorArgs: any[]): Object | null {
        let result = null;
        const cls = typeof className == "function" ? <Function>className : this.getClass(<string>className);

        if (cls) {
            if (constructorArgs?.length) {
                if (constructorArgs.length == 1 && Array.isArray(constructorArgs[0])) {
                    console.log("instantiator: args was array", className, constructorArgs);
                    constructorArgs = constructorArgs[0];
                }
            }

            return new (<any>cls)(...constructorArgs);
            // const xx: any[] = [cls];
            // return new xx[0](...constructorArgs);
            // https://stackoverflow.com/questions/5029329/dynamic-instantiation-in-javascript
            // const f: any = function(){}; // dummy function
            // f.prototype = (<any>cls).prototype; // reference same prototype
            // const o: any = new f(); // instantiate dummy function to copy prototype properties
            // cls.apply(o, constructorArgs); // call class constructor, supplying new object as context
            // o.constructor = cls; // assign correct constructor (not f)
            // return o;
        }
        // console.log("what", typeof className, className);

        try {
            result = Object.create(cls);
            console.log("e3e3", result, Object.create((<any>cls).prototype));
            //result = Object.create((<any>cls).prototype);
            //result = Object.create(info[2].prototype);
            //result = Object.create(f.prototype);
        } catch (err) {
            console.warn("could not instantiate", className, cls);
            return null;
        }
        if (constructorArgs && constructorArgs.length) {
            //result.constructor.apply(result, ...constructorArgs); //TODO: should work, no?
            result.constructor.apply(result, constructorArgs);
        } else {
            return result;
            //result.constructor.apply(result);
        }
        return result;
    }

    // public typify(definition: any, typeReplacements: IMapStringTo<string> = {}): Object {
    //     var type = typeof definition;
    //     if (type === "object" && definition !== null) {
    //         if (definition.constructor === Array) {
    //             const arr = <any[]>definition;
    //             for (var i = 0; i < arr.length; i++) {
    //                 arr[i] = this.typify(arr[i], typeReplacements);
    //             }
    //         } else {
    //             const typeKey = "__type";
    //             let className = definition[typeKey];
    //             if (className) {
    //                 className = typeReplacements[className] || className;
    //                 const obj = <any>this.instantiate(className);
    //                 if (obj["__preTypify"]) {
    //                     definition = obj["__preTypify"](definition);
    //                 }
    //                 const keys = Object.keys(definition).filter(k => k !== typeKey);
    //                 for (let k of keys) {
    //                     obj[k] = this.typify(definition[k], typeReplacements);
    //                 }
    //                 definition = obj;
    //             }
    //         }
    //     }
    //     return definition;
    // }
}


export class RandomSeed {
    private _inext: number;
    private _inextp: number;
    // private MBIG = 0x7fffffff;
    // private MSEED: number = 0x9a4ec86;
    // private MZ: number = 0;
    private _seed: number;
    private _seedArray: number[];
    get seed() { return this._seed };

    private getSampleForLargeRange() {
        let num = this.internalSample();
        if ((this.internalSample() % 2) == 0) {
            num = -num;
        }
        let num2 = num;
        num2 += 2147483646.0;
        return (num2 / 4294967293);
    }

    private internalSample() {
        let inext = this._inext;
        let inextp = this._inextp;
        if (++inext >= 0x38) {
            inext = 1;
        }
        if (++inextp >= 0x38) {
            inextp = 1;
        }
        let num = this._seedArray[inext] - this._seedArray[inextp];
        if (num < 0) {
            num += 0x7fffffff;
        }
        this._seedArray[inext] = num;
        this._inext = inext;
        this._inextp = inextp;
        return num;
    }

    nextInt() { return this.internalSample(); }
    nextMax(maxValue: number) {
        if (maxValue < 0) {
            throw ("Argument \"maxValue\" must be positive.");
        }
        return Math.round(this.sample() * maxValue);
    }
    nextMinMax(minValue: number, maxValue: number) {
        if (minValue > maxValue) {
            throw ("Argument \"minValue\" must be less than or equal to \"maxValue\".");
        }
        const num = maxValue - minValue;
        if (num <= 0x7fffffff) {
            return ((Math.round(this.sample() * num)) + minValue);
        }
        return ((Math.round(Number(this.getSampleForLargeRange() * num))) + minValue);
    }
    nextNumber() { return this.sample(); }
    private sample() { return (this.internalSample() * 4.6566128752457969E-10); }
    constructor(seed: number = 1) {
        this._seed = seed;
        this._seedArray = [0x38];
        let num2 = 0x9a4ec86 - Math.abs(seed);
        this._seedArray[0x37] = num2;
        let num3 = 1;
        for (let i = 1; i < 0x37; i++) {
            const index = (0x15 * i) % 0x37;
            this._seedArray[index] = num3;
            num3 = num2 - num3;
            if (num3 < 0) {
                num3 += 0x7fffffff;
            }
            num2 = this._seedArray[index];
        }
        for (let j = 1; j < 5; j++) {
            for (let k = 1; k < 0x38; k++) {
                this._seedArray[k] -= this._seedArray[1 + ((k + 30) % 0x37)];
                if (this._seedArray[k] < 0) {
                    this._seedArray[k] += 0x7fffffff;
                }
            }
        }
        this._inext = 0;
        this._inextp = 0x15;
    }
}

export class MathUtils {
    static approximately(value: number, target: number, threshold?: number) {
        if (threshold == null) threshold = 0.0000000000005;
        return Math.abs(value - target) < threshold;
    }
    static approximatelyDividable(value: number, mod: number, threshold?: number) {
        if (threshold === void 0) { threshold = 0.0000000000005; }
        return Math.abs(((value) % mod + mod) % mod) < threshold ||
            Math.abs(((value) % mod + mod) % mod - mod) < threshold;
    }
    static limitRange(value: number, min: number, max: number) {
        return Math.min(max, Math.max(min, value));
    }
}
