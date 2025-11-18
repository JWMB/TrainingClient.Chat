import { UserSessionApiClient, AccountApiClient, ApiException, GameDefinition, EnterPhaseResultEx, Meta, StimuliAndSolution, ResponseResultExtended, JsonObject, ConfigOverrides } from "./nswagclient";
import { ServiceProvider } from "./serviceProvider";

export class ApiWrapper {
	private static instance: ApiWrapper;

	private client: UserSessionApiClient;

	constructor(private baseUrl: string) {
		if (ApiWrapper.instance != null) {
			console.error("ApiWrapper already instantiated");
			this.client = new UserSessionApiClient("");
			return;
			// throw new Error('ApiWrapper already instantiated');
		}
		ApiWrapper.instance = this;

		this.client = new UserSessionApiClient(this.baseUrl, { fetch: (url, init) => fetch(url, init)});
	}

	async login(username: string, overrides?: ConfigOverrides) {
		const accountClient = new AccountApiClient(this.baseUrl, { fetch: (url, init) => fetch(url, init)});

		overrides = overrides || <ConfigOverrides>{};
		const populateOverridesFromUrlQuery = () => {
			const p = ServiceProvider.instance.urlParameters;
			if (!overrides.trainingPlan) overrides.trainingPlan = p.get("trainingPlan") || p.get("tp") || undefined;
		};
		populateOverridesFromUrlQuery();

		//ServiceProvider.instance.urlParameters
		const result = await accountClient.login(username, overrides);
		if (!result.sessionId) {
			throw new Error('No sessionId provided');
		}

		this.client = new UserSessionApiClient(this.baseUrl, { 
            fetch: (url, init) => {
                if (!init) init = {};
				const headers = init?.headers ? new Headers(init.headers) : new Headers();
				headers.set("Authorization", `Basic ${btoa(result.sessionId)}`);
				headers.set("sessionId", result.sessionId);
				init.headers = headers;
				init.cache = "no-cache";
                return fetch(url, init);
             }});

		return result;
	}

	async getAvailableActivities() { return await this.call(() => this.client.availableGames()); }
	async getGamesAvailableAndHistory() { 
		const history = await this.call(() => this.client.gameHistory());
		const available =  await this.call(() => this.getAvailableActivities());
		return { available, history };
	}
	private isInPhase: boolean = false;
	private currentEnterPhaseResult?: EnterPhaseResultEx;

	async enterGame(gameId: string) {
		this.isInPhase = false;
		return await this.call(() => this.client.enterGame(gameId));
	}
	async enterPhase(config?: object) {
		if (this.isInPhase) // already called enterPhase - use previously retrieved result
			return this.currentEnterPhaseResult;
		this.currentEnterPhaseResult = await this.call(() => this.client.enterPhase(config));
		this.isInPhase = true;
		return this.currentEnterPhaseResult;
	}
	async exitPhase() { return await this.call(() => this.client.exitPhase())};
	async exitGame() { return await this.call(() => this.client.exitGame())};

	async getConfigurables() { return await this.call(() => this.client.configurables())};
	async nextStimuli() { return await this.call(() => this.client.nextStimuli()); }
	async nextStimuliAndSolution() {
		const start = Date.now();
		const result = await this.call(() => this.client.nextStimuliAndSolution());
		// console.log("get stimsol", Date.now() - start);
		this.isInPhase = !!result;
		return result;
	 }
	async registerResponse(response: any) { 
		// console.log("registerresponse", response);
		return await this.call(() => this.client.responseExtended(response));
		// return await this.call(async () => { const r = await this.client.responseExtended(response); console.log("registerResponse", r); return r; })//this.client.responseExtended(response)); { return this.client.responseExtended(response); });
	}
	async getUserData() { return await this.call(() => this.client.userDataGet()); }
	async patchUserData(patch: {[key: string]: any}, replace?: boolean) { return await this.call(() => this.client.userDataPatch(replace, patch as JsonObject)); }
	async logout() {
		this.isInPhase = false;
		return await this.call(() => this.client.logout());
	};


	protected async call<T>(someCall: () => T | undefined) {
		try {
			return await someCall();
		} catch (err) {
			//console.log("WWW", JSON.stringify(err));
			throw err;
		}
	}
	protected async callWithErrorMessage<T>(somecall: () => T | undefined, errorMessage?: string) {
		const result = await somecall();
		if (result == undefined) {
			throw new Error(errorMessage || 'Error!');
		}
		return result;
	}
}

export class ApiWrapperAutologin extends ApiWrapper {
	private username?: string;
	private sessionId?: string;
	constructor(baseUrl: string, defaultUsername: string) {
		super(baseUrl);
		this.username = defaultUsername;
	}
	
	override async login(username: string) {
		const result = await super.login(username);
		this.sessionId = result.sessionId;
		return result;
	}

	protected override async call<T>(someCall: () => T | undefined) {
		if (this.sessionId == null && this.username) {
			await this.login(this.username);
		}

		try {
			//return super.call(() => someCall());
			return await someCall();
		} catch (err) {
			const parseError = (e: any) => {
				if (e instanceof ApiException) return e;
				if (typeof e !== "object") return { message: JSON.stringify(e), status: 0 };
				if (typeof e.status === "number") {
					return { message: e.message as string, status: e.status };
				}
				return null;
			};

			const e2 = parseError(err);
			if (e2?.status == 403 || e2?.status == 401) {
				if (this.username) {
					await this.login(this.username);
					return await someCall();
				}
			}
			throw err;
		}
	}
}
