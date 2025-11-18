import { StringUtils } from "../logiclib/utils";
import { ApiWrapperAutologin, ApiWrapper } from "./apiWrapper";
import { ApiWrapperFake } from "./ApiWrapperFake";
import { AudioMgr } from "./audio";
import { UserDataDto } from "./nswagclient";

export type Config = {
    api: {
        baseUrl: string,
        autoLoginUsername?: string,
    }
};

export class ServiceProvider {
    private static _instance: ServiceProvider;

    static defaultConfig?: Config;

    static get instance() {
        if (!ServiceProvider._instance) {
            if (!ServiceProvider.defaultConfig)
                throw new Error("No default config set");
            new ServiceProvider(ServiceProvider.defaultConfig);
            // console.log("sdqd", ServiceProvider._instance);
            // throw new Error("ServiceProvider not instantiated");
        }
        return ServiceProvider._instance;
    //     if (!ServiceProvider._instance) {
    //         // console.log("creating ServiceProvider");
    //         ServiceProvider._instance = new ServiceProvider();
    //     }
    //     return ServiceProvider._instance;
    }

    get config() { return this.config_; }

    constructor(private config_: Config) {
        // console.log("ServiceProvider startup");
        if (ServiceProvider._instance != null) {
            console.error("ServiceProvider existed");
        }
        ServiceProvider._instance = this;

        this._audio = new AudioMgr();

        if (!config_.api.baseUrl) {
            console.log("No baseUrl defined, using FakeApiWrapper");
            this._apiWrapper = new ApiWrapperFake();
        } else if (config_.api.autoLoginUsername) {
            this._apiWrapper = new ApiWrapperAutologin(config_.api.baseUrl, config_.api.autoLoginUsername);
        } else {
            this._apiWrapper = new ApiWrapper(config_.api.baseUrl);
        }
    }

    private _audio: AudioMgr;
    get audio() { return this._audio; }

    private _apiWrapper: ApiWrapper;
    get apiWrapper() { return this._apiWrapper; }

    private _userData: UserDataDto = new UserDataDto();
    get userData() { return this._userData; }
    set userData(value: UserDataDto) { this._userData = value; }

    get urlParameters() { return new URLSearchParams(window.location.search); }

    getConfigParameter(key: (string | string[])) { return ServiceProvider.getConfigParameterS(key); }

    static getConfigParameterS(key: (string | string[])): (string | null) {
        const keyToEnvKey = (k: string) => {
            const s = StringUtils.splitByUppercase(k);
            return `VITE_${s.map(o => o.toUpperCase()).join("_")}`;
        }
        const order = [
            (k: string) => new URLSearchParams(window.location.search).get(k),
            (k: string) => localStorage.getItem(k),
            (k: string) => (<any>import.meta.env)[keyToEnvKey(k)],
        ];
        if (typeof key === "string") key = [key];
        for (const k of key) {
            for (const func of order) {
                const val = func(k);
                if (val != "" && val != null) {
                    console.log("config", k, val);
                    return val;
                }
            }
        }
        return null;
    }
}
